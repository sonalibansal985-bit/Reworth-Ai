"""Tests for the hand-written normal equation implementation."""

import unittest

import numpy as np

from models.data import make_design_matrix
from models.normal_equation import fit_normal_equation, predict_linear


class NormalEquationTests(unittest.TestCase):
    def setUp(self):
        self.features = np.array(
            [[1, 64], [2, 128], [3, 256], [4, 64], [5, 128], [6, 256]],
            dtype=float,
        )
        self.X = make_design_matrix(self.features)
        self.y = 1000 + 50 * self.features[:, 0] + 10 * self.features[:, 1]

    def test_recovers_known_coefficients(self):
        theta = fit_normal_equation(self.X, self.y)
        np.testing.assert_allclose(theta, [1000, 50, 10], rtol=1e-9, atol=1e-9)

    def test_predict_matches_formula(self):
        theta = fit_normal_equation(self.X, self.y)
        predictions = predict_linear(theta, self.X)
        np.testing.assert_allclose(predictions, self.y, atol=1e-9)

    def test_singular_matrix_uses_pinv_fallback(self):
        # age and storage are identical columns, so XᵀX has no inverse.
        features = np.array([[1, 1], [2, 2], [3, 3], [4, 4]], dtype=float)
        X = make_design_matrix(features)
        y = 5 + 2 * features[:, 0]
        theta = fit_normal_equation(X, y)
        self.assertTrue(np.isfinite(theta).all())
        np.testing.assert_allclose(predict_linear(theta, X), y, atol=1e-8)

    def test_ridge_does_not_penalise_intercept(self):
        theta = fit_normal_equation(self.X, self.y, ridge=1e-6)
        self.assertAlmostEqual(theta[0], 1000.0, delta=1e-3)

    def test_rejects_mismatched_shapes(self):
        with self.assertRaises(ValueError):
            fit_normal_equation(np.ones((2, 3)), [1.0, 2.0])


if __name__ == "__main__":
    unittest.main()
