"""Seven-feature Indian smartphone resale ML pipeline (Ridge & Random Forest).

Implements leak-free scikit-learn preprocessing pipelines, shared stratified
train/test splitting, 5-fold cross-validation MAE on training data only,
held-out evaluation (MAE, RMSE, R²), and model-derived INR explanations.
"""

from __future__ import annotations

from functools import lru_cache
from typing import Any

import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, TransformerMixin
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import RidgeCV
from sklearn.model_selection import KFold, cross_val_score, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, OrdinalEncoder, StandardScaler

from .catalogue import (
    FUNCTIONAL_STATUSES,
    PHONE_CATALOGUE,
    PHYSICAL_CONDITIONS,
    SCREEN_CONDITIONS,
    get_spec,
    validate_phone_selection,
)
from .metrics import extended_metrics
from .resale_data import (
    FEATURE_COLUMNS,
    PROVENANCE_COLUMN,
    TARGET_COLUMN,
    load_resale_dataset,
)

RESALE_ALGORITHMS: tuple[str, ...] = ("ridge", "random_forest")
DEFAULT_TEST_SIZE = 0.20
DEFAULT_SEED = 42


class CatalogueEnricher(BaseEstimator, TransformerMixin):
    """Deterministically attach static catalogue attributes (no target leakage)."""

    def fit(self, X: pd.DataFrame, y=None):  # noqa: ANN001
        return self

    def transform(self, X: pd.DataFrame) -> pd.DataFrame:
        df = X.copy() if isinstance(X, pd.DataFrame) else pd.DataFrame(X, columns=FEATURE_COLUMNS)
        df["launch_price_inr"] = [
            float(get_spec(str(m)).launch_price(int(s)))
            for m, s in zip(df["model"], df["storage_gb"])
        ]
        df["release_year"] = [float(get_spec(str(m)).release_year) for m in df["model"]]
        return df


def _make_preprocessor() -> ColumnTransformer:
    return ColumnTransformer(
        transformers=[
            (
                "nominal",
                OneHotEncoder(handle_unknown="ignore", sparse_output=False),
                ["brand", "model"],
            ),
            (
                "ordinal",
                OrdinalEncoder(
                    categories=[
                        list(PHYSICAL_CONDITIONS),
                        list(SCREEN_CONDITIONS),
                        list(FUNCTIONAL_STATUSES),
                    ]
                ),
                ["physical_condition", "screen_condition", "functional_status"],
            ),
            (
                "numeric",
                "passthrough",
                ["storage_gb", "age_months", "launch_price_inr", "release_year"],
            ),
        ],
        remainder="drop",
    )


def _build_ridge_pipeline() -> Pipeline:
    return Pipeline(
        [
            ("enrich", CatalogueEnricher()),
            ("prep", _make_preprocessor()),
            ("scale", StandardScaler()),
            ("model", RidgeCV(alphas=(0.1, 0.5, 1.0, 3.0, 10.0, 25.0))),
        ]
    )


def _build_rf_pipeline(seed: int = DEFAULT_SEED) -> Pipeline:
    return Pipeline(
        [
            ("enrich", CatalogueEnricher()),
            ("prep", _make_preprocessor()),
            (
                "model",
                RandomForestRegressor(
                    n_estimators=260,
                    max_depth=16,
                    min_samples_leaf=1,
                    random_state=seed,
                    n_jobs=1,
                ),
            ),
        ]
    )


def _feature_names_from_pipeline(pipeline: Pipeline) -> list[str]:
    prep: ColumnTransformer = pipeline.named_steps["prep"]
    ohe: OneHotEncoder = prep.named_transformers_["nominal"]
    nominal_names = [
        name.replace("brand_", "Brand: ").replace("model_", "Model: ")
        for name in ohe.get_feature_names_out(["brand", "model"])
    ]
    ordinal_names = [
        "Physical condition (ordinal)",
        "Screen condition (ordinal)",
        "Functional status (ordinal)",
    ]
    numeric_names = [
        "Storage (GB)",
        "Age (months)",
        "Catalogue launch price (INR)",
        "Release year",
    ]
    return [*nominal_names, *ordinal_names, *numeric_names]


def _input_frame(
    brand: str,
    model: str,
    storage_gb: int,
    age_months: float,
    physical_condition: str,
    screen_condition: str,
    functional_status: str,
) -> pd.DataFrame:
    return pd.DataFrame(
        [
            {
                "brand": brand,
                "model": model,
                "storage_gb": int(storage_gb),
                "age_months": float(age_months),
                "physical_condition": physical_condition,
                "screen_condition": screen_condition,
                "functional_status": functional_status,
            }
        ]
    )


@lru_cache(maxsize=4)
def train_resale_bundle(
    source: str = "synthetic",
    test_size: float = DEFAULT_TEST_SIZE,
    seed: int = DEFAULT_SEED,
) -> dict[str, Any]:
    """Train and evaluate Ridge and Random Forest on a shared stratified split."""
    df, dataset_label = load_resale_dataset(source=source)
    X = df.loc[:, list(FEATURE_COLUMNS)].copy()
    y = df[TARGET_COLUMN].to_numpy(dtype=float)

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=test_size,
        random_state=seed,
        stratify=X["model"],
    )

    cv = KFold(n_splits=5, shuffle=True, random_state=seed)
    builders = {
        "ridge": _build_ridge_pipeline,
        "random_forest": lambda: _build_rf_pipeline(seed=seed),
    }

    trained_models: dict[str, Pipeline] = {}
    algorithm_summaries: dict[str, Any] = {}

    for key, builder in builders.items():
        # Cross-validation runs strictly inside X_train so X_test never leaks.
        cv_scores = -cross_val_score(
            builder(),
            X_train,
            y_train,
            cv=cv,
            scoring="neg_mean_absolute_error",
            n_jobs=1,
        )
        pipe = builder()
        pipe.fit(X_train, y_train)
        test_preds = pipe.predict(X_test)
        metrics = extended_metrics(y_test, test_preds)
        metrics["cv_mae"] = float(np.mean(cv_scores))
        metrics["cv_mae_std"] = float(np.std(cv_scores))

        trained_models[key] = pipe
        feature_names = _feature_names_from_pipeline(pipe)

        if key == "ridge":
            estimator = pipe.named_steps["model"]
            importances = [
                {
                    "feature": fname,
                    "coefficient_standardized": float(coef),
                    "abs_effect": float(abs(coef)),
                }
                for fname, coef in zip(feature_names, estimator.coef_)
            ]
            importances.sort(key=lambda item: item["abs_effect"], reverse=True)
            extra = {
                "alpha": float(estimator.alpha_),
                "intercept": float(estimator.intercept_),
                "coefficients": importances,
                "method": "Ridge Regression (L2-regularized linear model with StandardScaler + OneHot/Ordinal encoding)",
            }
        else:
            estimator = pipe.named_steps["model"]
            importances = [
                {
                    "feature": fname,
                    "importance": float(imp),
                }
                for fname, imp in zip(feature_names, estimator.feature_importances_)
            ]
            importances.sort(key=lambda item: item["importance"], reverse=True)
            extra = {
                "n_estimators": int(estimator.n_estimators),
                "max_depth": int(estimator.max_depth),
                "feature_importances": importances,
                "method": "Random Forest Regressor (non-linear ensemble of 220 decision trees)",
            }

        algorithm_summaries[key] = {
            "metrics": metrics,
            "test_predictions": [float(v) for v in test_preds],
            "training": extra,
        }

    test_records = [
        {
            "brand": str(row["brand"]),
            "model": str(row["model"]),
            "storage_gb": int(row["storage_gb"]),
            "age_months": float(row["age_months"]),
            "physical_condition": str(row["physical_condition"]),
            "screen_condition": str(row["screen_condition"]),
            "functional_status": str(row["functional_status"]),
            "actual_inr": float(actual),
        }
        for (_, row), actual in zip(X_test.iterrows(), y_test)
    ]

    summary = {
        "dataset_label": dataset_label,
        "data_source": source,
        "n_records": int(len(df)),
        "feature_columns": list(FEATURE_COLUMNS),
        "target_column": TARGET_COLUMN,
        "currency": "INR",
        "currency_symbol": "₹",
        "split": {
            "seed": int(seed),
            "test_fraction": float(test_size),
            "train_size": int(len(X_train)),
            "test_size": int(len(X_test)),
            "cv_folds": 5,
            "stratified_by": "model",
            "test_actual": [float(v) for v in y_test],
            "test_records": test_records,
        },
        "algorithms": algorithm_summaries,
        "comparison": {
            "winner_by_rmse": (
                "random_forest"
                if algorithm_summaries["random_forest"]["metrics"]["rmse"]
                <= algorithm_summaries["ridge"]["metrics"]["rmse"]
                else "ridge"
            ),
            "mae_difference": float(
                abs(
                    algorithm_summaries["ridge"]["metrics"]["mae"]
                    - algorithm_summaries["random_forest"]["metrics"]["mae"]
                )
            ),
            "r2_difference": float(
                abs(
                    algorithm_summaries["ridge"]["metrics"]["r2"]
                    - algorithm_summaries["random_forest"]["metrics"]["r2"]
                )
            ),
        },
    }

    return {
        "summary": summary,
        "models": trained_models,
        "dataframe": df,
    }


def _explain_prediction(
    pipe: Pipeline,
    brand: str,
    model: str,
    storage_gb: int,
    age_months: float,
    physical_condition: str,
    screen_condition: str,
    functional_status: str,
) -> dict[str, Any]:
    """Compute sequential model-evaluated INR step impacts from a mint 0-month baseline."""
    steps = [
        (
            "Baseline (0m, 128 GB, Like New)",
            _input_frame(brand, model, 128, 0, "Like New", "No Damage", "Fully Functional"),
        ),
        (
            f"Storage tier ({storage_gb} GB)",
            _input_frame(brand, model, storage_gb, 0, "Like New", "No Damage", "Fully Functional"),
        ),
        (
            f"Device age ({age_months:g} months)",
            _input_frame(brand, model, storage_gb, age_months, "Like New", "No Damage", "Fully Functional"),
        ),
        (
            f"Physical condition ({physical_condition})",
            _input_frame(brand, model, storage_gb, age_months, physical_condition, "No Damage", "Fully Functional"),
        ),
        (
            f"Screen condition ({screen_condition})",
            _input_frame(brand, model, storage_gb, age_months, physical_condition, screen_condition, "Fully Functional"),
        ),
        (
            f"Functional status ({functional_status})",
            _input_frame(brand, model, storage_gb, age_months, physical_condition, screen_condition, functional_status),
        ),
    ]

    values = [float(max(1000.0, pipe.predict(frame)[0])) for _, frame in steps]
    contributions = [{"label": steps[0][0], "delta_inr": values[0], "is_base": True}]
    for idx in range(1, len(steps)):
        contributions.append(
            {
                "label": steps[idx][0],
                "delta_inr": float(values[idx] - values[idx - 1]),
                "is_base": False,
            }
        )

    return {
        "baseline_0m_inr": values[0],
        "final_inr": values[-1],
        "contributions": contributions,
    }


def predict_resale(
    *,
    brand: str,
    model: str,
    storage_gb: int,
    age_months: float,
    physical_condition: str,
    screen_condition: str,
    functional_status: str,
    algorithm: str = "random_forest",
    source: str = "synthetic",
) -> dict[str, Any]:
    """Predict resale value in INR using the 7 finalized inputs."""
    if algorithm not in RESALE_ALGORITHMS:
        raise ValueError(f"Unknown algorithm: {algorithm}")

    spec = validate_phone_selection(
        brand=brand,
        model=model,
        storage_gb=int(storage_gb),
        age_months=float(age_months),
        physical_condition=physical_condition,
        screen_condition=screen_condition,
        functional_status=functional_status,
    )
    bundle = train_resale_bundle(source=source)
    frame = _input_frame(
        brand=brand,
        model=model,
        storage_gb=int(storage_gb),
        age_months=float(age_months),
        physical_condition=physical_condition,
        screen_condition=screen_condition,
        functional_status=functional_status,
    )

    predictions: dict[str, float] = {}
    explanations: dict[str, Any] = {}
    for alg in RESALE_ALGORITHMS:
        pipe = bundle["models"][alg]
        raw_pred = float(max(1000.0, pipe.predict(frame)[0]))
        predictions[alg] = round(raw_pred, 2)
        explanations[alg] = _explain_prediction(
            pipe,
            brand=brand,
            model=model,
            storage_gb=int(storage_gb),
            age_months=float(age_months),
            physical_condition=physical_condition,
            screen_condition=screen_condition,
            functional_status=functional_status,
        )

    launch_price = spec.launch_price(int(storage_gb))
    chosen_price = predictions[algorithm]
    retention_pct = round((chosen_price / launch_price) * 100.0, 1)

    return {
        "algorithm": algorithm,
        "dataset_label": bundle["summary"]["dataset_label"],
        "data_source": source,
        "currency": "INR",
        "currency_symbol": "₹",
        "input": {
            "brand": brand,
            "model": model,
            "storage_gb": int(storage_gb),
            "age_months": float(age_months),
            "physical_condition": physical_condition,
            "screen_condition": screen_condition,
            "functional_status": functional_status,
        },
        "catalogue": {
            "launch_price_inr": launch_price,
            "release_year": spec.release_year,
            "image": spec.image,
            "tagline": spec.tagline,
        },
        "predicted_price_inr": chosen_price,
        "retention_pct": retention_pct,
        "depreciation_inr": round(max(0.0, launch_price - chosen_price), 2),
        "all_predictions_inr": predictions,
        "explanation": explanations[algorithm],
        "explanations": explanations,
    }


def resale_depreciation_curve(
    *,
    brand: str,
    model: str,
    physical_condition: str = "Good",
    screen_condition: str = "No Damage",
    functional_status: str = "Fully Functional",
    algorithm: str = "random_forest",
    max_months: int = 48,
    step_months: int = 3,
    source: str = "synthetic",
) -> dict[str, Any]:
    """Generate 128 GB and 256 GB resale depreciation curves across age_months."""
    if algorithm not in RESALE_ALGORITHMS:
        raise ValueError(f"Unknown algorithm: {algorithm}")
    spec = validate_phone_selection(
        brand=brand,
        model=model,
        storage_gb=128,
        age_months=0,
        physical_condition=physical_condition,
        screen_condition=screen_condition,
        functional_status=functional_status,
    )
    bundle = train_resale_bundle(source=source)
    pipe = bundle["models"][algorithm]

    months = list(range(0, int(max_months) + 1, int(step_months)))
    series: dict[str, list[float]] = {}
    for storage in (128, 256):
        rows = pd.DataFrame(
            [
                {
                    "brand": brand,
                    "model": model,
                    "storage_gb": storage,
                    "age_months": float(m),
                    "physical_condition": physical_condition,
                    "screen_condition": screen_condition,
                    "functional_status": functional_status,
                }
                for m in months
            ]
        )
        preds = np.maximum(1000.0, pipe.predict(rows))
        series[str(storage)] = [round(float(v), 2) for v in preds]

    return {
        "algorithm": algorithm,
        "dataset_label": bundle["summary"]["dataset_label"],
        "data_source": source,
        "currency": "INR",
        "brand": brand,
        "model": model,
        "launch_prices_inr": dict(spec.launch_prices_inr),
        "months": months,
        "series": series,
        "conditions": {
            "physical_condition": physical_condition,
            "screen_condition": screen_condition,
            "functional_status": functional_status,
        },
    }


def resale_data_explorer(source: str = "synthetic") -> dict[str, Any]:
    """Aggregate dataset distributions, model summaries, and records for Data Playground."""
    bundle = train_resale_bundle(source=source)
    df: pd.DataFrame = bundle["dataframe"]

    by_model = []
    for spec in PHONE_CATALOGUE:
        sub = df[df["model"] == spec.model]
        by_model.append(
            {
                "brand": spec.brand,
                "model": spec.model,
                "count": int(len(sub)),
                "mean_price_inr": round(float(sub[TARGET_COLUMN].mean()), 0),
                "min_price_inr": round(float(sub[TARGET_COLUMN].min()), 0),
                "max_price_inr": round(float(sub[TARGET_COLUMN].max()), 0),
                "launch_128_inr": spec.launch_price(128),
                "launch_256_inr": spec.launch_price(256),
            }
        )

    by_condition = [
        {
            "condition": cond,
            "count": int((df["physical_condition"] == cond).sum()),
            "mean_price_inr": round(
                float(df.loc[df["physical_condition"] == cond, TARGET_COLUMN].mean()), 0
            ),
        }
        for cond in PHYSICAL_CONDITIONS
    ]

    by_screen = [
        {
            "screen_condition": cond,
            "count": int((df["screen_condition"] == cond).sum()),
            "mean_price_inr": round(
                float(df.loc[df["screen_condition"] == cond, TARGET_COLUMN].mean()), 0
            ),
        }
        for cond in SCREEN_CONDITIONS
    ]

    by_functional = [
        {
            "functional_status": cond,
            "count": int((df["functional_status"] == cond).sum()),
            "mean_price_inr": round(
                float(df.loc[df["functional_status"] == cond, TARGET_COLUMN].mean()), 0
            ),
        }
        for cond in FUNCTIONAL_STATUSES
    ]

    return {
        "dataset_label": bundle["summary"]["dataset_label"],
        "data_source": source,
        "provenance_note": (
            "Synthetic benchmark records generated separately from genuine observations. "
            "No fabricated market transactions."
        ),
        "n_records": int(len(df)),
        "currency": "INR",
        "stats": {
            "mean_price_inr": round(float(df[TARGET_COLUMN].mean()), 0),
            "median_price_inr": round(float(df[TARGET_COLUMN].median()), 0),
            "min_price_inr": round(float(df[TARGET_COLUMN].min()), 0),
            "max_price_inr": round(float(df[TARGET_COLUMN].max()), 0),
            "mean_age_months": round(float(df["age_months"].mean()), 1),
        },
        "by_model": by_model,
        "by_condition": by_condition,
        "by_screen": by_screen,
        "by_functional": by_functional,
        "records": df.to_dict(orient="records"),
    }
