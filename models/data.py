"""Load and prepare the phone-sales dataset.

The bundled CSV is illustrative sample data, not real market data. Every
result produced by this package carries ``DATASET_LABEL`` so a downstream
page cannot accidentally present an estimate as a verified market price.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

DATASET_LABEL = "Illustrative sample data — not verified market prices."
FEATURE_NAMES = ("age", "storage")
TARGET_NAME = "price"
COLUMNS = (*FEATURE_NAMES, TARGET_NAME)

DEFAULT_TEST_SIZE = 0.25
DEFAULT_SEED = 42
MIN_RECORDS = 4

PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATA_PATH = PROJECT_ROOT / "data" / "phone_sales.csv"


class DataValidationError(ValueError):
    """Raised when records cannot be used for regression."""


def validate_records(records: Any) -> pd.DataFrame:
    """Return a clean float DataFrame with age, storage and price columns."""
    if isinstance(records, pd.DataFrame):
        df = records.copy()
    else:
        try:
            df = pd.DataFrame(records)
        except Exception as exc:  # noqa: BLE001 - convert to a domain error
            raise DataValidationError(
                "Records must be a table or a list of dictionaries."
            ) from exc

    missing = [column for column in COLUMNS if column not in df.columns]
    if missing:
        raise DataValidationError(f"Missing column(s): {', '.join(missing)}")

    df = df.loc[:, list(COLUMNS)]
    for column in COLUMNS:
        df[column] = pd.to_numeric(df[column], errors="coerce")

    if df[list(COLUMNS)].isna().any().any():
        raise DataValidationError("All age, storage and price values must be numbers.")

    df = df.astype(float)
    if (df["age"] < 0).any():
        raise DataValidationError("Age cannot be negative.")
    if (df["storage"] <= 0).any():
        raise DataValidationError("Storage must be greater than zero.")
    if (df["price"] <= 0).any():
        raise DataValidationError("Price must be greater than zero.")
    if len(df) < MIN_RECORDS:
        raise DataValidationError(f"At least {MIN_RECORDS} records are required.")

    return df.reset_index(drop=True)


def load_records(path: str | Path = DEFAULT_DATA_PATH) -> pd.DataFrame:
    """Read the bundled CSV (or a given path) and validate it."""
    try:
        raw = pd.read_csv(path)
    except (OSError, pd.errors.ParserError) as exc:
        raise DataValidationError(f"Could not read dataset at {path}: {exc}") from exc
    return validate_records(raw)


def make_design_matrix(features: Any) -> np.ndarray:
    """Build ``[1, age, storage]`` rows from a DataFrame or a two-column array."""
    if isinstance(features, pd.DataFrame):
        values = features.loc[:, list(FEATURE_NAMES)].to_numpy(dtype=float)
    else:
        values = np.asarray(features, dtype=float)

    if values.ndim != 2 or values.shape[1] != len(FEATURE_NAMES):
        raise DataValidationError("Features must contain exactly age and storage.")

    return np.column_stack((np.ones(values.shape[0]), values))


def split_records(
    records: Any,
    test_size: float = DEFAULT_TEST_SIZE,
    seed: int = DEFAULT_SEED,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Deterministic train/test split shared by both algorithms."""
    df = validate_records(records)
    if not 0.0 < test_size < 1.0:
        raise DataValidationError("test_size must be between 0 and 1.")

    n_test = max(1, int(round(len(df) * test_size)))
    n_test = min(n_test, len(df) - len(COLUMNS))
    if n_test < 1 or len(df) - n_test < len(COLUMNS):
        raise DataValidationError("Not enough rows for a train/test split.")

    order = np.random.default_rng(seed).permutation(len(df))
    train_index = np.sort(order[n_test:])
    test_index = np.sort(order[:n_test])
    return (
        df.iloc[train_index].reset_index(drop=True),
        df.iloc[test_index].reset_index(drop=True),
    )


def describe_records(records: Any) -> dict[str, Any]:
    """Summary statistics for the Data Playground."""
    df = validate_records(records)
    return {
        "count": int(len(df)),
        "columns": {
            column: {
                "min": float(df[column].min()),
                "mean": float(df[column].mean()),
                "max": float(df[column].max()),
            }
            for column in COLUMNS
        },
        "dataset_label": DATASET_LABEL,
    }
