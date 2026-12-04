"""Dataset loading, validation, and separated synthetic data generation for India resale scope.

IMPORTANT DATA INTEGRITY RULE:
- Synthetic benchmark records live in ``data/synthetic_resale_india.csv`` and carry
  ``data_source == "synthetic"``.
- Genuine resale observations (if collected and supplied later) belong in a separate
  file ``data/genuine_resale_observations.csv`` with ``data_source == "genuine"``.
- Synthetic records are NEVER mixed silently into genuine observations or claimed
  as real-world transactions.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from .catalogue import (
    BRANDS,
    FUNCTIONAL_STATUSES,
    PHONE_CATALOGUE,
    PHYSICAL_CONDITIONS,
    SCREEN_CONDITIONS,
    STORAGE_OPTIONS,
    get_spec,
)

PROJECT_ROOT = Path(__file__).resolve().parents[1]
SYNTHETIC_DATA_PATH = PROJECT_ROOT / "data" / "synthetic_resale_india.csv"
GENUINE_DATA_PATH = PROJECT_ROOT / "data" / "genuine_resale_observations.csv"

SYNTHETIC_LABEL = (
    "Synthetic Indian market benchmark data — strictly separated from genuine market observations."
)
GENUINE_LABEL = "Genuine Indian resale observations."

FEATURE_COLUMNS: tuple[str, ...] = (
    "brand",
    "model",
    "storage_gb",
    "age_months",
    "physical_condition",
    "screen_condition",
    "functional_status",
)
TARGET_COLUMN = "resale_price_inr"
PROVENANCE_COLUMN = "data_source"

_PHYSICAL_FACTOR = {
    "Like New": 1.00,
    "Good": 0.91,
    "Fair": 0.80,
    "Poor": 0.66,
}
_SCREEN_FACTOR = {
    "No Damage": 1.00,
    "Minor Scratches": 0.92,
    "Cracked": 0.71,
}
_FUNCTIONAL_FACTOR = {
    "Fully Functional": 1.00,
    "Minor Issues": 0.84,
    "Major Issues": 0.56,
}


class ResaleDataError(ValueError):
    """Raised when 7-feature resale records fail validation."""


def generate_synthetic_resale_dataset(
    n_rows: int = 480,
    seed: int = 42,
    save_path: Path | None = SYNTHETIC_DATA_PATH,
) -> pd.DataFrame:
    """Generate a reproducible synthetic Indian resale benchmark dataset.

    Models realistic non-linear depreciation over age_months, brand/model retention
    differences, storage tier effects, and condition/screen/functional penalties.
    """
    rng = np.random.default_rng(seed)

    physical_probs = [0.24, 0.42, 0.24, 0.10]
    screen_probs = [0.54, 0.32, 0.14]
    functional_probs = [0.72, 0.20, 0.08]

    rows: list[dict[str, Any]] = []
    # Guarantee balanced coverage across every model and storage variant first, then sample.
    base_pairs = [(spec, storage) for spec in PHONE_CATALOGUE for storage in STORAGE_OPTIONS]
    for index in range(n_rows):
        if index < len(base_pairs) * 10:
            spec, storage_gb = base_pairs[index % len(base_pairs)]
        else:
            spec = PHONE_CATALOGUE[int(rng.integers(0, len(PHONE_CATALOGUE)))]
            storage_gb = int(rng.choice(STORAGE_OPTIONS))

        # Realistic max age bounds tied slightly to release timeline while spanning 1..48m.
        max_age = min(48, max(12, (2026 - spec.release_year) * 12 + 12))
        age_months = int(rng.integers(1, max_age + 1))

        physical = str(rng.choice(PHYSICAL_CONDITIONS, p=physical_probs))
        screen = str(rng.choice(SCREEN_CONDITIONS, p=screen_probs))
        functional = str(rng.choice(FUNCTIONAL_STATUSES, p=functional_probs))

        launch_price = spec.launch_price(storage_gb)
        # Immediate open-box resale step-down + compound monthly depreciation.
        monthly_decay = spec.annual_retention ** (age_months / 12.0)
        open_box_factor = 0.90 if age_months <= 2 else 0.87

        base_value = launch_price * open_box_factor * monthly_decay
        condition_multiplier = (
            _PHYSICAL_FACTOR[physical]
            * _SCREEN_FACTOR[screen]
            * _FUNCTIONAL_FACTOR[functional]
        )
        # Extra compounding penalty when both screen and functional issues coexist.
        if screen == "Cracked" and functional != "Fully Functional":
            condition_multiplier *= 0.90

        noise = float(rng.normal(1.0, 0.025))
        price_inr = round(max(4500.0, base_value * condition_multiplier * noise) / 100.0) * 100

        rows.append(
            {
                "brand": spec.brand,
                "model": spec.model,
                "storage_gb": int(storage_gb),
                "age_months": int(age_months),
                "physical_condition": physical,
                "screen_condition": screen,
                "functional_status": functional,
                "resale_price_inr": int(price_inr),
                "data_source": "synthetic",
            }
        )

    df = pd.DataFrame(rows)
    if save_path is not None:
        save_path.parent.mkdir(parents=True, exist_ok=True)
        df.to_csv(save_path, index=False)
    return df


def validate_resale_records(df: pd.DataFrame) -> pd.DataFrame:
    """Validate 7-feature Indian smartphone resale records."""
    required = [*FEATURE_COLUMNS, TARGET_COLUMN, PROVENANCE_COLUMN]
    missing = [col for col in required if col not in df.columns]
    if missing:
        raise ResaleDataError(f"Missing required column(s): {', '.join(missing)}")

    clean = df.loc[:, required].copy()
    if not clean["brand"].isin(BRANDS).all():
        raise ResaleDataError("Dataset contains unsupported brand(s).")

    valid_models = {spec.model for spec in PHONE_CATALOGUE}
    if not clean["model"].isin(valid_models).all():
        raise ResaleDataError("Dataset contains unsupported phone model(s).")

    for idx, row in clean[["brand", "model"]].drop_duplicates().iterrows():
        if get_spec(row["model"]).brand != row["brand"]:
            raise ResaleDataError(
                f"Mismatched brand '{row['brand']}' and model '{row['model']}' at row {idx}."
            )

    clean["storage_gb"] = pd.to_numeric(clean["storage_gb"], errors="coerce")
    clean["age_months"] = pd.to_numeric(clean["age_months"], errors="coerce")
    clean[TARGET_COLUMN] = pd.to_numeric(clean[TARGET_COLUMN], errors="coerce")

    if clean[["storage_gb", "age_months", TARGET_COLUMN]].isna().any().any():
        raise ResaleDataError("Numeric columns contain invalid or missing values.")

    if not clean["storage_gb"].isin(STORAGE_OPTIONS).all():
        raise ResaleDataError(f"storage_gb must be one of {STORAGE_OPTIONS}.")
    if (clean["age_months"] < 0).any() or (clean["age_months"] > 60).any():
        raise ResaleDataError("age_months must be between 0 and 60.")
    if (clean[TARGET_COLUMN] <= 0).any():
        raise ResaleDataError("resale_price_inr must be positive.")

    if not clean["physical_condition"].isin(PHYSICAL_CONDITIONS).all():
        raise ResaleDataError("Invalid physical_condition value.")
    if not clean["screen_condition"].isin(SCREEN_CONDITIONS).all():
        raise ResaleDataError("Invalid screen_condition value.")
    if not clean["functional_status"].isin(FUNCTIONAL_STATUSES).all():
        raise ResaleDataError("Invalid functional_status value.")
    if not clean[PROVENANCE_COLUMN].isin(["synthetic", "genuine"]).all():
        raise ResaleDataError("data_source must be 'synthetic' or 'genuine'.")

    clean["storage_gb"] = clean["storage_gb"].astype(int)
    clean["age_months"] = clean["age_months"].astype(float)
    clean[TARGET_COLUMN] = clean[TARGET_COLUMN].astype(float)
    return clean.reset_index(drop=True)


def load_resale_dataset(source: str = "synthetic") -> tuple[pd.DataFrame, str]:
    """Load either the synthetic benchmark dataset or genuine observations separately."""
    if source == "genuine":
        if not GENUINE_DATA_PATH.exists():
            raise ResaleDataError(
                "No genuine market observation dataset exists yet at data/genuine_resale_observations.csv."
            )
        df = pd.read_csv(GENUINE_DATA_PATH)
        clean = validate_resale_records(df)
        if not (clean[PROVENANCE_COLUMN] == "genuine").all():
            raise ResaleDataError("Genuine dataset cannot contain synthetic rows.")
        return clean, GENUINE_LABEL

    if source != "synthetic":
        raise ResaleDataError(f"Unknown dataset source '{source}'.")

    if not SYNTHETIC_DATA_PATH.exists():
        df = generate_synthetic_resale_dataset(save_path=SYNTHETIC_DATA_PATH)
    else:
        df = pd.read_csv(SYNTHETIC_DATA_PATH)
    clean = validate_resale_records(df)
    return clean, SYNTHETIC_LABEL
