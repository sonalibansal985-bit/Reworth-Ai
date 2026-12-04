"""One source of truth for every model number shown in ReWorth AI.

Both algorithms are trained here on the same validated data and the same
deterministic split. Pages and API routes only read from these results, so
nothing displayed in the UI can be invented or go stale.
"""

from __future__ import annotations

from typing import Any

import numpy as np

from .data import (
    DATASET_LABEL,
    DEFAULT_SEED,
    DEFAULT_TEST_SIZE,
    FEATURE_NAMES,
    TARGET_NAME,
    load_records,
    make_design_matrix,
    split_records,
    validate_records,
)
from .gradient_descent import fit_gradient_descent
from .metrics import all_metrics
from .normal_equation import fit_normal_equation, predict_linear

ALGORITHMS = ("normal_equation", "gradient_descent")


def _numbers(values) -> list[float]:
    return [float(value) for value in np.asarray(values).reshape(-1)]


def _coefficient_dict(theta) -> dict[str, float]:
    return {
        "intercept": float(theta[0]),
        "age": float(theta[1]),
        "storage": float(theta[2]),
    }


def _downsample(values, max_points: int = 120) -> list[float]:
    """Keep a chart-friendly sample of a long cost history."""
    values = list(values)
    if len(values) <= max_points:
        return values
    indices = np.linspace(0, len(values) - 1, max_points, dtype=int)
    return [values[int(index)] for index in indices]


def build_model_result(
    records=None,
    *,
    test_size: float = DEFAULT_TEST_SIZE,
    seed: int = DEFAULT_SEED,
) -> dict[str, Any]:
    """Train and compare both algorithms on the same data and split."""
    data = load_records() if records is None else validate_records(records)
    train, test = split_records(data, test_size=test_size, seed=seed)

    X_train = make_design_matrix(train)
    y_train = train[TARGET_NAME].to_numpy(dtype=float)
    X_test = make_design_matrix(test)
    y_test = test[TARGET_NAME].to_numpy(dtype=float)

    normal_theta = fit_normal_equation(X_train, y_train)
    gradient = fit_gradient_descent(X_train, y_train)

    normal_predictions = predict_linear(normal_theta, X_test)
    gradient_predictions = predict_linear(gradient["coefficients"], X_test)
    normal_metrics = all_metrics(y_test, normal_predictions)
    gradient_metrics = all_metrics(y_test, gradient_predictions)

    coefficient_gap = float(np.max(np.abs(normal_theta - gradient["coefficients"])))
    convergence_note = (
        "before its cost change fell below tolerance."
        if gradient["converged"]
        else "without reaching the tolerance limit."
    )

    return {
        "dataset_label": DATASET_LABEL,
        "n_records": int(len(data)),
        "feature_names": list(FEATURE_NAMES),
        "target_name": TARGET_NAME,
        "split": {
            "seed": int(seed),
            "test_fraction": float(test_size),
            "train_size": int(len(train)),
            "test_size": int(len(test)),
            "train_ages": _numbers(train["age"].to_numpy()),
            "test_ages": _numbers(test["age"].to_numpy()),
            "test_actual": _numbers(y_test),
            "test_features": [
                [float(row[1]), float(row[2])] for row in X_test
            ],
        },
        "algorithms": {
            "normal_equation": {
                "coefficients": _coefficient_dict(normal_theta),
                "metrics": normal_metrics,
                "test_predictions": _numbers(normal_predictions),
                "training": {
                    "method": "closed-form solve of (XᵀX)θ = Xᵀy",
                    "iterations": 0,
                    "note": (
                        "No iterative training; exact up to floating-point precision."
                    ),
                },
            },
            "gradient_descent": {
                "coefficients": _coefficient_dict(gradient["coefficients"]),
                "metrics": gradient_metrics,
                "test_predictions": _numbers(gradient_predictions),
                "training": {
                    "method": "batch gradient descent on scaled age and storage",
                    "learning_rate": gradient["learning_rate"],
                    "max_iterations": gradient["max_iterations"],
                    "iterations_run": gradient["iterations_run"],
                    "converged": bool(gradient["converged"]),
                    "final_cost": gradient["final_cost"],
                    "cost_history": _downsample(gradient["cost_history"]),
                    "cost_history_length": len(gradient["cost_history"]),
                    "feature_means": _numbers(gradient["feature_means"]),
                    "feature_stds": _numbers(gradient["feature_stds"]),
                    "note": "Coefficients converted back to original units.",
                },
            },
        },
        "comparison": {
            "coefficient_max_difference": coefficient_gap,
            "mae_difference": float(
                abs(normal_metrics["mae"] - gradient_metrics["mae"])
            ),
            "explanation": (
                "Both methods minimise the same squared-error cost on the same "
                f"{len(train)} training rows. Gradient Descent ran "
                f"{gradient['iterations_run']} iterations {convergence_note} "
                "Normal Equation solves the system directly, so any small gap "
                "comes from finite gradient-descent steps and floating-point "
                "arithmetic — not from a different objective."
            ),
        },
    }


def predict_price(
    age: float,
    storage: float,
    algorithm: str = "normal_equation",
    records=None,
    *,
    test_size: float = DEFAULT_TEST_SIZE,
    seed: int = DEFAULT_SEED,
) -> dict[str, Any]:
    """Predict a resale price using a trained coefficient set."""
    if algorithm not in ALGORITHMS:
        raise ValueError(f"Unknown algorithm: {algorithm}")

    result = build_model_result(records, test_size=test_size, seed=seed)
    coefficients = result["algorithms"][algorithm]["coefficients"]
    base = coefficients["intercept"]
    age_effect = coefficients["age"] * float(age)
    storage_effect = coefficients["storage"] * float(storage)

    return {
        "algorithm": algorithm,
        "dataset_label": DATASET_LABEL,
        "age": float(age),
        "storage": float(storage),
        "predicted_price": base + age_effect + storage_effect,
        "breakdown": {
            "base": base,
            "age_effect": age_effect,
            "storage_effect": storage_effect,
        },
        "coefficients": coefficients,
    }


def price_curve(
    storage: float,
    min_age: float = 0.0,
    max_age: float = 6.0,
    steps: int = 25,
    algorithm: str = "normal_equation",
    records=None,
    *,
    test_size: float = DEFAULT_TEST_SIZE,
    seed: int = DEFAULT_SEED,
) -> dict[str, Any]:
    """Model-generated price-versus-age series for charts and the slider."""
    if algorithm not in ALGORITHMS:
        raise ValueError(f"Unknown algorithm: {algorithm}")
    if steps < 2:
        raise ValueError("steps must be at least 2.")
    if max_age <= min_age:
        raise ValueError("max_age must be greater than min_age.")

    result = build_model_result(records, test_size=test_size, seed=seed)
    coefficients = result["algorithms"][algorithm]["coefficients"]
    ages = np.linspace(float(min_age), float(max_age), int(steps))
    prices = (
        coefficients["intercept"]
        + coefficients["age"] * ages
        + coefficients["storage"] * float(storage)
    )

    return {
        "algorithm": algorithm,
        "dataset_label": DATASET_LABEL,
        "storage": float(storage),
        "ages": _numbers(ages),
        "prices": _numbers(prices),
        "coefficients": coefficients,
    }
