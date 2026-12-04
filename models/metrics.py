"""Regression error metrics, implemented directly with NumPy."""

from __future__ import annotations

import numpy as np


def _prepare(y_true, y_pred) -> tuple[np.ndarray, np.ndarray]:
    actual = np.asarray(y_true, dtype=float).reshape(-1)
    predicted = np.asarray(y_pred, dtype=float).reshape(-1)
    if actual.size == 0 or actual.shape != predicted.shape:
        raise ValueError(
            "y_true and y_pred must be non-empty arrays of the same length."
        )
    return actual, predicted


def mae(y_true, y_pred) -> float:
    """Mean absolute error."""
    actual, predicted = _prepare(y_true, y_pred)
    return float(np.mean(np.abs(actual - predicted)))


def mse(y_true, y_pred) -> float:
    """Mean squared error."""
    actual, predicted = _prepare(y_true, y_pred)
    return float(np.mean((actual - predicted) ** 2))


def rmse(y_true, y_pred) -> float:
    """Root mean squared error."""
    return float(np.sqrt(mse(y_true, y_pred)))


def r2(y_true, y_pred) -> float:
    """Coefficient of determination (R²)."""
    actual, predicted = _prepare(y_true, y_pred)
    ss_res = float(np.sum((actual - predicted) ** 2))
    ss_tot = float(np.sum((actual - np.mean(actual)) ** 2))
    if ss_tot == 0.0:
        return 1.0 if ss_res == 0.0 else 0.0
    return float(1.0 - ss_res / ss_tot)


def all_metrics(y_true, y_pred) -> dict[str, float]:
    """MAE, MSE and RMSE for one set of predictions."""
    actual, predicted = _prepare(y_true, y_pred)
    error = actual - predicted
    squared_error = error**2
    return {
        "mae": float(np.mean(np.abs(error))),
        "mse": float(np.mean(squared_error)),
        "rmse": float(np.sqrt(np.mean(squared_error))),
    }


def extended_metrics(y_true, y_pred) -> dict[str, float]:
    """MAE, RMSE and R² for multi-feature regression evaluation."""
    actual, predicted = _prepare(y_true, y_pred)
    error = actual - predicted
    squared_error = error**2
    return {
        "mae": float(np.mean(np.abs(error))),
        "rmse": float(np.sqrt(np.mean(squared_error))),
        "r2": r2(actual, predicted),
    }
