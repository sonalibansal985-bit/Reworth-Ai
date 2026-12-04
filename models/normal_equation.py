"""Closed-form linear regression via the normal equation (NumPy only).

We solve ``(XᵀX)θ = Xᵀy`` instead of forming an explicit matrix inverse,
which is both faster and more numerically stable. If the system is singular,
a pseudo-inverse fallback still returns a least-squares solution.
"""

from __future__ import annotations

import numpy as np


def fit_normal_equation(X, y, *, ridge: float = 0.0) -> np.ndarray:
    """Fit ``Price = b0 + b1·Age + b2·Storage`` and return [b0, b1, b2]."""
    X = np.asarray(X, dtype=float)
    y = np.asarray(y, dtype=float).reshape(-1)

    if X.ndim != 2 or X.shape[0] != y.size or X.shape[0] < X.shape[1]:
        raise ValueError("X must have more rows than columns and match y in length.")

    xtx = X.T @ X
    xty = X.T @ y

    if ridge:
        penalty = np.eye(X.shape[1]) * float(ridge)
        penalty[0, 0] = 0.0  # never penalise the intercept
        xtx = xtx + penalty

    try:
        return np.linalg.solve(xtx, xty)
    except np.linalg.LinAlgError:
        # XᵀX is singular or too ill-conditioned: fall back to least squares.
        return np.linalg.pinv(X) @ y


def predict_linear(coefficients, X) -> np.ndarray:
    """Predict with coefficients in original feature units."""
    return np.asarray(X, dtype=float) @ np.asarray(coefficients, dtype=float)
