import { useEffect, useState } from 'react'
import PageHeader from '../components/PageHeader.jsx'
import Card from '../components/Card.jsx'
import MetricCard from '../components/MetricCard.jsx'
import Disclaimer from '../components/Disclaimer.jsx'
import { ErrorState, Loading } from '../components/StateViews.jsx'
import { Bar, Line, Scatter } from '../components/charts.js'
import { api } from '../lib/api.js'
import { baseChartOptions, brand, chartFont, inr, number } from '../theme.js'

const RESALE_METHODS = [
  { id: 'ridge', label: 'Ridge Regression', tag: 'L2-regularized linear', color: brand.forest },
  { id: 'random_forest', label: 'Random Forest', tag: 'Non-linear tree ensemble', color: brand.emerald },
]

const LINEAR_METHODS = [
  { id: 'normal_equation', label: 'Normal Equation', tag: 'Closed form', color: brand.forest },
  { id: 'gradient_descent', label: 'Gradient Descent', tag: 'Iterative', color: brand.emerald },
]

export default function ModelArena() {
  const [tab, setTab] = useState('resale')
  const [resaleSummary, setResaleSummary] = useState(null)
  const [linearSummary, setLinearSummary] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  async function load() {
    setLoading(true)
    setError('')
    try {
      const [v2, v1] = await Promise.all([
        api.get('/api/v2/models/summary'),
        api.get('/api/model/summary'),
      ])
      setResaleSummary(v2)
      setLinearSummary(v1)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  if (loading) {
    return (
      <div>
        <PageHeader eyebrow="Page 03 · Model Arena" title="Compare regression algorithms" />
        <div className="container-rw py-12"><Loading /></div>
      </div>
    )
  }

  if (error || !resaleSummary || !linearSummary) {
    return (
      <div>
        <PageHeader eyebrow="Page 03 · Model Arena" title="Compare regression algorithms" />
        <div className="container-rw py-12"><ErrorState message={error} onRetry={load} /></div>
      </div>
    )
  }

  // ── 7-Feature Resale Charts (Ridge vs Random Forest) ───────────────────────
  const resaleErrorChart = {
    labels: ['Held-out MAE (₹)', 'Held-out RMSE (₹)', '5-Fold CV MAE (₹)'],
    datasets: RESALE_METHODS.map((m) => ({
      label: m.label,
      data: [
        resaleSummary.algorithms[m.id].metrics.mae,
        resaleSummary.algorithms[m.id].metrics.rmse,
        resaleSummary.algorithms[m.id].metrics.cv_mae,
      ],
      backgroundColor: m.color,
      borderRadius: 4,
      barPercentage: 0.65,
    })),
  }

  const testRecords = resaleSummary.split.test_records || []
  const actualVsPredScatter = {
    datasets: [
      ...RESALE_METHODS.map((m) => ({
        label: m.label,
        data: testRecords.map((rec, idx) => ({
          x: rec.actual_inr,
          y: resaleSummary.algorithms[m.id].test_predictions[idx],
        })),
        backgroundColor: m.color,
        pointRadius: 4.5,
        pointHoverRadius: 6,
      })),
    ],
  }

  const ridgeCoefs = (resaleSummary.algorithms.ridge.training.coefficients || []).slice(0, 10)
  const ridgeCoefChart = {
    labels: ridgeCoefs.map((item) => item.feature),
    datasets: [
      {
        label: 'Standardized Ridge Coefficient',
        data: ridgeCoefs.map((item) => item.coefficient_standardized),
        backgroundColor: ridgeCoefs.map((item) =>
          item.coefficient_standardized >= 0 ? brand.emerald : '#B45309',
        ),
        borderRadius: 4,
      },
    ],
  }

  const rfImportances = (resaleSummary.algorithms.random_forest.training.feature_importances || []).slice(0, 10)
  const rfImpChart = {
    labels: rfImportances.map((item) => item.feature),
    datasets: [
      {
        label: 'Random Forest Importance',
        data: rfImportances.map((item) => item.importance * 100),
        backgroundColor: brand.emerald,
        borderRadius: 4,
      },
    ],
  }

  // ── Preserved Normal Equation vs Gradient Descent Charts ───────────────────
  const linearLabels = linearSummary.split.test_features.map(
    ([age, storage]) => `${age} yr · ${storage} GB`,
  )
  const linearErrorChart = {
    labels: ['MAE', 'MSE', 'RMSE'],
    datasets: LINEAR_METHODS.map((method) => ({
      label: method.label,
      data: ['mae', 'mse', 'rmse'].map(
        (metric) => linearSummary.algorithms[method.id].metrics[metric],
      ),
      backgroundColor: method.color,
      borderRadius: 4,
      barPercentage: 0.65,
    })),
  }

  const linearPredictionChart = {
    labels: linearLabels,
    datasets: [
      {
        label: 'Actual (test set)',
        data: linearSummary.split.test_actual,
        borderColor: brand.muted,
        backgroundColor: brand.muted,
        borderDash: [5, 4],
        pointRadius: 4,
        tension: 0.25,
      },
      ...LINEAR_METHODS.map((method) => ({
        label: method.label,
        data: linearSummary.algorithms[method.id].test_predictions,
        borderColor: method.color,
        backgroundColor: method.color,
        pointRadius: 4,
        tension: 0.25,
      })),
    ],
  }

  const costChart = {
    labels: linearSummary.algorithms.gradient_descent.training.cost_history.map((_, index) => index),
    datasets: [
      {
        label: 'Squared-error cost',
        data: linearSummary.algorithms.gradient_descent.training.cost_history,
        borderColor: brand.emerald,
        backgroundColor: 'rgba(4, 120, 87, 0.12)',
        pointRadius: 0,
        borderWidth: 2,
        fill: true,
        tension: 0.15,
      },
    ],
  }

  return (
    <div>
      <PageHeader
        eyebrow="Page 03 · Model Arena"
        title="Algorithm Comparison & Evaluation"
        description="Evaluate Ridge Regression against Random Forest on the 7-feature Indian resale dataset, and inspect the foundational Normal Equation vs. Gradient Descent experiment."
      >
        <div className="inline-flex rounded-lg border border-hairline bg-white p-1 shadow-soft">
          <button
            type="button"
            onClick={() => setTab('resale')}
            className={`rounded-md px-4 py-2 text-xs font-semibold transition-all ${
              tab === 'resale'
                ? 'bg-emerald text-white'
                : 'text-forest hover:bg-emerald-soft/50'
            }`}
          >
            Ridge vs. Random Forest (7-Feature)
          </button>
          <button
            type="button"
            onClick={() => setTab('linear')}
            className={`rounded-md px-4 py-2 text-xs font-semibold transition-all ${
              tab === 'linear'
                ? 'bg-emerald text-white'
                : 'text-forest hover:bg-emerald-soft/50'
            }`}
          >
            Normal Eq. vs. Gradient Descent
          </button>
        </div>
      </PageHeader>

      <div className="container-rw space-y-8 py-12">
        <Disclaimer compact />

        {tab === 'resale' ? (
          <>
            <div className="grid gap-6 lg:grid-cols-2">
              {RESALE_METHODS.map((method) => {
                const block = resaleSummary.algorithms[method.id]
                const m = block.metrics
                return (
                  <Card key={method.id} className="animate-fade-up">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="eyebrow">{method.tag}</div>
                        <h2 className="mt-2 font-display text-3xl font-semibold text-forest">
                          {method.label}
                        </h2>
                      </div>
                      <span
                        className="mt-1.5 h-3 w-3 rounded-full"
                        style={{ backgroundColor: method.color }}
                      />
                    </div>

                    <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <MetricCard label="MAE" value={inr(m.mae)} accent />
                      <MetricCard label="RMSE" value={inr(m.rmse)} />
                      <MetricCard label="R²" value={number(m.r2, 4)} accent />
                      <MetricCard
                        label="5-Fold CV MAE"
                        value={inr(m.cv_mae)}
                        hint={`± ${inr(m.cv_mae_std)}`}
                      />
                    </div>

                    <div className="mt-6 rounded-lg border border-hairline bg-ivory/70 px-4 py-3.5 text-xs leading-relaxed text-muted">
                      <span className="font-semibold text-forest">Pipeline:</span>{' '}
                      {block.training.method}.{' '}
                      {method.id === 'ridge'
                        ? `Selected L2 alpha = ${block.training.alpha} via CV on training split only.`
                        : `Trained ${block.training.n_estimators} trees (max depth ${block.training.max_depth}) on ${resaleSummary.split.train_size} training rows.`}
                    </div>
                  </Card>
                )
              })}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card
                title="Error & Cross-Validation Comparison"
                subtitle={`Lower is better · ${resaleSummary.split.train_size} train / ${resaleSummary.split.test_size} held-out test rows (seed ${resaleSummary.split.seed})`}
              >
                <div className="h-[300px]">
                  <Bar
                    data={resaleErrorChart}
                    options={{
                      ...baseChartOptions,
                      scales: {
                        ...baseChartOptions.scales,
                        y: {
                          ...baseChartOptions.scales.y,
                          ticks: { ...chartFont, color: brand.muted, callback: (v) => inr(v) },
                        },
                      },
                    }}
                  />
                </div>
              </Card>

              <Card
                title="Predicted vs. Actual Resale Price"
                subtitle="Held-out test observations (INR ₹) — tight diagonal clustering indicates strong fit"
              >
                <div className="h-[300px]">
                  <Scatter
                    data={actualVsPredScatter}
                    options={{
                      ...baseChartOptions,
                      scales: {
                        x: {
                          ...baseChartOptions.scales.x,
                          title: { display: true, text: 'Actual Price (₹)', color: brand.muted, font: chartFont },
                          ticks: { ...chartFont, color: brand.muted, callback: (v) => inr(v) },
                        },
                        y: {
                          ...baseChartOptions.scales.y,
                          title: { display: true, text: 'Predicted Price (₹)', color: brand.muted, font: chartFont },
                          ticks: { ...chartFont, color: brand.muted, callback: (v) => inr(v) },
                        },
                      },
                    }}
                  />
                </div>
              </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card
                title="Ridge Standardized Coefficients"
                subtitle="Top 10 features by magnitude (scaled feature units, L2 regularized)"
              >
                <div className="h-[330px]">
                  <Bar
                    data={ridgeCoefChart}
                    options={{
                      ...baseChartOptions,
                      indexAxis: 'y',
                      plugins: { ...baseChartOptions.plugins, legend: { display: false } },
                    }}
                  />
                </div>
              </Card>

              <Card
                title="Random Forest Feature Importances"
                subtitle="Top 10 features by Gini impurity reduction (%)"
              >
                <div className="h-[330px]">
                  <Bar
                    data={rfImpChart}
                    options={{
                      ...baseChartOptions,
                      indexAxis: 'y',
                      plugins: { ...baseChartOptions.plugins, legend: { display: false } },
                      scales: {
                        ...baseChartOptions.scales,
                        x: {
                          ...baseChartOptions.scales.x,
                          ticks: { ...chartFont, color: brand.muted, callback: (v) => `${number(v, 0)}%` },
                        },
                      },
                    }}
                  />
                </div>
              </Card>
            </div>

            <Card
              title="Why both models are included"
              subtitle="Linear regularization vs. non-linear interaction learning"
            >
              <div className="grid gap-6 md:grid-cols-2">
                <div className="rounded-lg border border-hairline bg-ivory/60 p-5">
                  <div className="eyebrow">Ridge Regression</div>
                  <p className="mt-2 text-sm leading-relaxed text-forest/85">
                    Applies L2 regularization across standardized one-hot brand/model
                    indicators, ordinal condition encodings, and numeric age/storage
                    features. It prevents collinearity blow-up and yields clean,
                    interpretable additive weights, though it cannot natively curve
                    compound depreciation without non-linear terms.
                  </p>
                </div>
                <div className="rounded-lg border border-hairline bg-ivory/60 p-5">
                  <div className="eyebrow">Random Forest Regressor</div>
                  <p className="mt-2 text-sm leading-relaxed text-forest/85">
                    Averages 220 decision trees trained on bootstrapped subsets of the
                    training split. It naturally captures non-linear age decay and
                    interactions (for instance, cracked-screen penalties scaling with
                    device launch tier), while keeping preprocessing strictly inside the
                    cross-validated pipeline to prevent leakage.
                  </p>
                </div>
              </div>
            </Card>
          </>
        ) : (
          <>
            <div className="grid gap-6 lg:grid-cols-2">
              {LINEAR_METHODS.map((method) => {
                const block = linearSummary.algorithms[method.id]
                const coefficients = block.coefficients
                const training = block.training
                return (
                  <Card key={method.id} className="animate-fade-up">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="eyebrow">{method.tag}</div>
                        <h2 className="mt-2 font-display text-3xl font-semibold text-forest">
                          {method.label}
                        </h2>
                      </div>
                      <span
                        className="mt-1.5 h-3 w-3 rounded-full"
                        style={{ backgroundColor: method.color }}
                      />
                    </div>

                    <div className="mt-6 grid grid-cols-3 gap-3">
                      <MetricCard label="b₀ · intercept" value={number(coefficients.intercept, 0)} />
                      <MetricCard label="b₁ · age" value={number(coefficients.age, 1)} accent />
                      <MetricCard label="b₂ · storage" value={number(coefficients.storage, 2)} accent />
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-3">
                      <MetricCard label="MAE" value={number(block.metrics.mae, 0)} />
                      <MetricCard label="MSE" value={number(block.metrics.mse, 0)} />
                      <MetricCard label="RMSE" value={number(block.metrics.rmse, 0)} />
                    </div>

                    <div className="mt-5 rounded-lg border border-hairline bg-ivory px-4 py-3 text-xs leading-relaxed text-muted">
                      {method.id === 'normal_equation' ? (
                        <>
                          <span className="font-semibold text-forest">Training:</span>{' '}
                          {training.note} Iterations: {training.iterations}.
                        </>
                      ) : (
                        <>
                          <span className="font-semibold text-forest">Training:</span>{' '}
                          {training.iterations_run} of {training.max_iterations} iterations,
                          learning rate {training.learning_rate}, converged{' '}
                          {training.converged ? 'yes' : 'no'}, final cost{' '}
                          {number(training.final_cost, 0)}.
                        </>
                      )}
                    </div>
                  </Card>
                )
              })}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card title="Held-out error comparison" subtitle="Same 3 test rows · log scale">
                <div className="h-[280px]">
                  <Bar
                    data={linearErrorChart}
                    options={{
                      ...baseChartOptions,
                      scales: {
                        ...baseChartOptions.scales,
                        y: {
                          ...baseChartOptions.scales.y,
                          type: 'logarithmic',
                          ticks: { ...chartFont, color: brand.muted, callback: (value) => number(value, 0) },
                        },
                      },
                    }}
                  />
                </div>
              </Card>

              <Card title="Test set predictions" subtitle="Normal Equation vs. Gradient Descent vs. Actual">
                <div className="h-[280px]">
                  <Line data={linearPredictionChart} options={baseChartOptions} />
                </div>
              </Card>
            </div>

            <Card title="Gradient Descent cost convergence" subtitle="Squared-error cost falling toward the closed-form solution">
              <div className="h-[260px]">
                <Line
                  data={costChart}
                  options={{
                    ...baseChartOptions,
                    plugins: { ...baseChartOptions.plugins, legend: { display: false } },
                  }}
                />
              </div>
            </Card>

            <Card title="Comparison summary">
              <p className="text-sm leading-relaxed text-forest/85">
                {linearSummary.comparison.explanation}
              </p>
              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                <MetricCard
                  label="Max coefficient gap"
                  value={number(linearSummary.comparison.coefficient_max_difference, 6)}
                />
                <MetricCard
                  label="MAE gap"
                  value={number(linearSummary.comparison.mae_difference, 4)}
                />
                <MetricCard
                  label="Split"
                  value={`${linearSummary.split.train_size} train / ${linearSummary.split.test_size} test`}
                  hint={`seed ${linearSummary.split.seed}`}
                />
              </div>
            </Card>
          </>
        )}
      </div>
    </div>
  )
}
