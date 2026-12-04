"""Batch gradient descent for linear regression, written with NumPy.

Age and storage are standardised using training statistics only; the
intercept column is left untouched. After training, coefficients are
converted back to the original units so they are directly comparable with
the normal equation's coefficients:

    b2 = θ2 / σ2
    b1 = θ1 / σ1
    b0 = θ0 − b1·μ1 − b2·μ2
"""

from __future__ import annotations

import numpy as np

DEFAULT_LEARNING_RATE = 0.01
DEFAULT_ITERATIONS = 5000
DEFAULT_TOLERANCE = 1e-8


def _scale_features(X: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Standardise columns 1..n; column 0 is the intercept and stays 1."""
    X_scaled = np.array(X, dtype=float, copy=True)
    means = np.zeros(X_scaled.shape[1])
    stds = np.ones(X_scaled.shape[1])

    for column in range(1, X_scaled.shape[1]):
        means[column] = X_scaled[:, column].mean()
        stds[column] = X_scaled[:, column].std()
        if stds[column] == 0.0:
            stds[column] = 1.0
        X_scaled[:, column] = (X_scaled[:, column] - means[column]) / stds[column]

    return X_scaled, means, stds


def unscale_coefficients(theta_scaled, means, stds) -> np.ndarray:
    """Convert coefficients from scaled features back to original units."""
    theta = np.asarray(theta_scaled, dtype=float).copy()
    means = np.asarray(means, dtype=float)
    stds = np.asarray(stds, dtype=float)

    slopes = theta[1:] / stds[1:]
    theta[0] = theta[0] - float(np.dot(slopes, means[1:]))
    theta[1:] = slopes
    return theta


def fit_gradient_descent(
    X,
    y,
    *,
    learning_rate: float = DEFAULT_LEARNING_RATE,
    n_iterations: int = DEFAULT_ITERATIONS,
    tolerance: float = DEFAULT_TOLERANCE,
) -> dict:
    """Fit via batch gradient descent; return coefficients and training info."""
    X = np.asarray(X, dtype=float)
    y = np.asarray(y, dtype=float).reshape(-1)

    if X.ndim != 2 or X.shape[0] != y.size or X.shape[0] < X.shape[1]:
        raise ValueError("X must have more rows than columns and match y in length.")
    if learning_rate <= 0:
        raise ValueError("learning_rate must be positive.")
    if n_iterations < 1:
        raise ValueError("n_iterations must be at least 1.")
    if tolerance < 0:
        raise ValueError("tolerance cannot be negative.")

    X_scaled, means, stds = _scale_features(X)
    m = X_scaled.shape[0]
    theta = np.zeros(X_scaled.shape[1])
    cost_history: list[float] = []
    previous_cost = np.inf
    converged = False

    for _ in range(n_iterations):
        errors = X_scaled @ theta - y
        cost = float(np.dot(errors, errors) / (2 * m))
        cost_history.append(cost)

        if abs(previous_cost - cost) < tolerance:
            converged = True
            break

        previous_cost = cost
        theta -= (learning_rate / m) * (X_scaled.T @ errors)

    return {
        "coefficients": unscale_coefficients(theta, means, stds),
        "coefficients_scaled": theta,
        "cost_history": cost_history,
        "final_cost": cost_history[-1],
        "iterations_run": len(cost_history),
        "converged": bool(converged),
        "learning_rate": float(learning_rate),
        "tolerance": float(tolerance),
        "max_iterations": int(n_iterations),
        "feature_means": means,
        "feature_stds": stds,
    }
