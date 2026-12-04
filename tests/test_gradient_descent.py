"""Tests for the hand-written gradient descent implementation."""

import unittest

import numpy as np

from models.data import load_records, make_design_matrix, split_records
from models.gradient_descent import fit_gradient_descent, unscale_coefficients
from models.normal_equation import fit_normal_equation


class GradientDescentTests(unittest.TestCase):
    def setUp(self):
        train, _ = split_records(load_records())
        self.X = make_design_matrix(train)
        self.y = train["price"].to_numpy(dtype=float)

    def test_matches_normal_equation_in_original_units(self):
        expected = fit_normal_equation(self.X, self.y)
        actual = fit_gradient_descent(self.X, self.y)["coefficients"]
        np.testing.assert_allclose(actual, expected, rtol=1e-4, atol=1e-2)

    def test_cost_decreases(self):
        history = fit_gradient_descent(self.X, self.y)["cost_history"]
        self.assertGreater(history[0], history[-1])
        self.assertTrue(all(np.isfinite(cost) for cost in history))
        self.assertTrue(all(later <= earlier + 1e-6 for earlier, later in zip(history, history[1:])))

    def test_converges_before_iteration_limit(self):
        result = fit_gradient_descent(
            self.X, self.y, n_iterations=10000, tolerance=1e-4
        )
        self.assertTrue(result["converged"])
        self.assertLess(result["iterations_run"], 10000)

    def test_unscale_coefficients_formula(self):
        theta_scaled = np.array([100.0, -2.0, 3.0])
        means = np.array([0.0, 2.5, 150.0])
        stds = np.array([1.0, 1.2, 80.0])
        expected_b2 = 3.0 / 80.0
        expected_b1 = -2.0 / 1.2
        expected_b0 = 100.0 - expected_b1 * 2.5 - expected_b2 * 150.0
        np.testing.assert_allclose(
            unscale_coefficients(theta_scaled, means, stds),
            [expected_b0, expected_b1, expected_b2],
        )

    def test_intercept_column_is_not_scaled(self):
        X = np.ones((5, 1))
        y = np.array([1.0, 2.0, 3.0, 4.0, 5.0])
        result = fit_gradient_descent(X, y, n_iterations=5000, tolerance=1e-12)
        np.testing.assert_array_equal(result["feature_means"], [0.0])
        np.testing.assert_array_equal(result["feature_stds"], [1.0])
        self.assertAlmostEqual(result["coefficients"][0], y.mean(), delta=1e-5)

    def test_rejects_invalid_settings(self):
        with self.assertRaises(ValueError):
            fit_gradient_descent(self.X, self.y, learning_rate=0)
        with self.assertRaises(ValueError):
            fit_gradient_descent(self.X, self.y, n_iterations=0)


if __name__ == "__main__":
    unittest.main()
