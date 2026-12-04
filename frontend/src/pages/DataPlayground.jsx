import { useEffect, useMemo, useState } from 'react'
import PageHeader from '../components/PageHeader.jsx'
import Card from '../components/Card.jsx'
import MetricCard from '../components/MetricCard.jsx'
import Disclaimer from '../components/Disclaimer.jsx'
import { ErrorState, Loading } from '../components/StateViews.jsx'
import { Bar, Line, Scatter } from '../components/charts.js'
import { api } from '../lib/api.js'
import { baseChartOptions, brand, chartFont, inr, money, number } from '../theme.js'

const BRAND_COLORS = {
  Apple: brand.forest,
  Samsung: brand.emerald,
  OnePlus: '#0D9488',
}

const STORAGES = [64, 128, 256]
const STORAGE_COLORS = [brand.emerald, brand.forest, brand.muted]

export default function DataPlayground() {
  const [tab, setTab] = useState('explorer')

  // 7-feature Indian dataset explorer state
  const [resaleData, setResaleData] = useState(null)
  const [brandFilter, setBrandFilter] = useState('All')

  // Preserved 2-feature linear retrain sandbox state
  const [records, setRecords] = useState([])
  const [original, setOriginal] = useState([])
  const [summary, setSummary] = useState(null)
  const [baseline, setBaseline] = useState(null)
  const [curves, setCurves] = useState(null)
  const [storage, setStorage] = useState(128)
  const [busy, setBusy] = useState(false)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([
      api.get('/api/v2/data'),
      api.get('/api/data'),
      api.get('/api/model/summary'),
      api.get('/api/curve?storage=128&algorithm=normal_equation&min_age=0&max_age=6&steps=25'),
      api.get('/api/curve?storage=128&algorithm=gradient_descent&min_age=0&max_age=6&steps=25'),
    ])
      .then(([v2, data, model, normal, gradient]) => {
        if (!active) return
        setResaleData(v2)
        setRecords(data.records)
        setOriginal(data.records)
        setSummary(model)
        setBaseline(model)
        setCurves({ normal_equation: normal, gradient_descent: gradient })
      })
      .catch((err) => {
        if (active) setError(err.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!curves) return
    let active = true
    Promise.all([
      api.get(`/api/curve?storage=${storage}&algorithm=normal_equation&min_age=0&max_age=6&steps=25`),
      api.get(`/api/curve?storage=${storage}&algorithm=gradient_descent&min_age=0&max_age=6&steps=25`),
    ])
      .then(([normal, gradient]) => {
        if (active) setCurves({ normal_equation: normal, gradient_descent: gradient })
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [storage]) // eslint-disable-line react-hooks/exhaustive-deps

  const filteredResaleRows = useMemo(() => {
    if (!resaleData?.records) return []
    const rows =
      brandFilter === 'All'
        ? resaleData.records
        : resaleData.records.filter((r) => r.brand === brandFilter)
    return rows.slice(0, 60)
  }, [resaleData, brandFilter])

  // Explorer Charts
  const resaleScatter = useMemo(() => {
    if (!resaleData?.records) return { datasets: [] }
    return {
      datasets: ['Apple', 'Samsung', 'OnePlus'].map((b) => ({
        label: b,
        data: resaleData.records
          .filter((r) => r.brand === b && (brandFilter === 'All' || brandFilter === b))
          .map((r) => ({ x: r.age_months, y: r.resale_price_inr })),
        backgroundColor: BRAND_COLORS[b],
        pointRadius: 3.5,
        pointHoverRadius: 5.5,
      })),
    }
  }, [resaleData, brandFilter])

  const conditionBar = useMemo(() => {
    if (!resaleData?.by_condition) return { labels: [], datasets: [] }
    return {
      labels: resaleData.by_condition.map((c) => c.condition),
      datasets: [
        {
          label: 'Mean Resale Price (₹)',
          data: resaleData.by_condition.map((c) => c.mean_price_inr),
          backgroundColor: [brand.emerald, brand.forest, '#0D9488', '#B45309'],
          borderRadius: 4,
        },
      ],
    }
  }, [resaleData])

  const modelComparisonBar = useMemo(() => {
    if (!resaleData?.by_model) return { labels: [], datasets: [] }
    return {
      labels: resaleData.by_model.map((m) => m.model),
      datasets: [
        {
          label: 'Launch 128 GB (₹)',
          data: resaleData.by_model.map((m) => m.launch_128_inr),
          backgroundColor: brand.emeraldSoft,
          borderColor: brand.emerald,
          borderWidth: 1,
          borderRadius: 4,
        },
        {
          label: 'Mean Resale (₹)',
          data: resaleData.by_model.map((m) => m.mean_price_inr),
          backgroundColor: brand.emerald,
          borderRadius: 4,
        },
      ],
    }
  }, [resaleData])

  // Sandbox handlers
  function updateRow(index, field, value) {
    setRecords((current) =>
      current.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [field]: value === '' ? '' : Number(value) } : row,
      ),
    )
  }

  function addRow() {
    const averagePrice = records.length
      ? records.reduce((sum, row) => sum + Number(row.price || 0), 0) / records.length
      : 10000
    setRecords((current) => [
      ...current,
      { age: 1, storage: 64, price: Math.round(averagePrice) },
    ])
  }

  async function retrain(data = records) {
    setBusy(true)
    setError('')
    try {
      const response = await api.post('/api/retrain', {
        records: data.map((row) => ({
          age: Number(row.age),
          storage: Number(row.storage),
          price: Number(row.price),
        })),
      })
      setSummary(response)
      setCurves(response.curves)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  function reset() {
    setRecords(original)
    retrain(original)
  }

  const sandboxScatter = {
    datasets: STORAGES.map((value, index) => ({
      label: `${value} GB`,
      data: records
        .filter((row) => Number(row.storage) === value && row.age !== '' && row.price !== '')
        .map((row) => ({ x: Number(row.age), y: Number(row.price) })),
      backgroundColor: STORAGE_COLORS[index],
      pointRadius: 5,
      pointHoverRadius: 7,
    })),
  }

  const sandboxLine = curves
    ? {
        labels: curves.normal_equation.ages.map((value) => `${value}`),
        datasets: [
          {
            label: 'Normal Equation (current)',
            data: curves.normal_equation.prices,
            borderColor: brand.forest,
            backgroundColor: brand.forest,
            pointRadius: 0,
            borderWidth: 2,
            tension: 0.2,
          },
          {
            label: 'Gradient Descent (current)',
            data: curves.gradient_descent.prices,
            borderColor: brand.emerald,
            backgroundColor: brand.emerald,
            pointRadius: 0,
            borderWidth: 2,
            borderDash: [6, 4],
            tension: 0.2,
          },
        ],
      }
    : { labels: [], datasets: [] }

  return (
    <div>
      <PageHeader
        eyebrow="Page 06 · Data Playground"
        title="Dataset Explorer & Training Sandbox"
        description="Explore the 7-feature Indian market synthetic dataset across brands and conditions, or interactively edit and retrain the 2-feature linear models."
      >
        <div className="inline-flex rounded-lg border border-hairline bg-white p-1 shadow-soft">
          <button
            type="button"
            onClick={() => setTab('explorer')}
            className={`rounded-md px-4 py-2 text-xs font-semibold transition-all ${
              tab === 'explorer'
                ? 'bg-emerald text-white'
                : 'text-forest hover:bg-emerald-soft/50'
            }`}
          >
            7-Feature Dataset Explorer
          </button>
          <button
            type="button"
            onClick={() => setTab('sandbox')}
            className={`rounded-md px-4 py-2 text-xs font-semibold transition-all ${
              tab === 'sandbox'
                ? 'bg-emerald text-white'
                : 'text-forest hover:bg-emerald-soft/50'
            }`}
          >
            Linear Retrain Sandbox
          </button>
        </div>
      </PageHeader>

      <div className="container-rw space-y-8 py-12">
        {loading && <Loading label="Loading datasets…" />}
        {error && <ErrorState message={error} onRetry={() => window.location.reload()} />}

        {!loading && !error && tab === 'explorer' && resaleData && (
          <>
            <Disclaimer compact>
              {resaleData.provenance_note} Source file: <code>data/synthetic_resale_india.csv</code> ({resaleData.n_records} rows, tagged <code>data_source=synthetic</code>).
            </Disclaimer>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard label="Dataset Size" value={`${resaleData.n_records} rows`} hint="Synthetic benchmark" />
              <MetricCard label="Mean Resale Price" value={inr(resaleData.stats.mean_price_inr)} accent />
              <MetricCard label="Median Resale Price" value={inr(resaleData.stats.median_price_inr)} />
              <MetricCard label="Mean Device Age" value={`${resaleData.stats.mean_age_months} mo`} />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card
                title="Resale Price vs. Device Age (Months)"
                subtitle="Separated by smartphone brand"
                action={
                  <div className="flex flex-wrap gap-1.5">
                    {['All', 'Apple', 'Samsung', 'OnePlus'].map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => setBrandFilter(b)}
                        className={`chip !px-3 !py-1.5 ${brandFilter === b ? 'chip-active' : ''}`}
                      >
                        {b}
                      </button>
                    ))}
                  </div>
                }
              >
                <div className="h-[320px]">
                  <Scatter
                    data={resaleScatter}
                    options={{
                      ...baseChartOptions,
                      scales: {
                        x: {
                          ...baseChartOptions.scales.x,
                          title: { display: true, text: 'Age (months)', color: brand.muted, font: chartFont },
                        },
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
                title="Physical Condition Impact"
                subtitle="Mean synthetic resale value across condition tiers"
              >
                <div className="h-[320px]">
                  <Bar
                    data={conditionBar}
                    options={{
                      ...baseChartOptions,
                      plugins: { ...baseChartOptions.plugins, legend: { display: false } },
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
            </div>

            <Card
              title="Catalogue Launch Price vs. Mean Resale Value"
              subtitle="Across all 8 supported flagship models"
            >
              <div className="h-[310px]">
                <Bar
                  data={modelComparisonBar}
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
              title="Dataset Records Preview"
              subtitle={`Showing first ${filteredResaleRows.length} rows (${brandFilter}) · data_source = synthetic`}
            >
              <div className="max-h-[400px] overflow-auto rounded-lg border border-hairline">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead className="sticky top-0 bg-emerald-soft/75 text-[10px] uppercase tracking-wider text-emerald-deep">
                    <tr>
                      <th className="px-3 py-3 font-semibold">Brand</th>
                      <th className="px-3 py-3 font-semibold">Model</th>
                      <th className="px-3 py-3 font-semibold">Storage</th>
                      <th className="px-3 py-3 font-semibold">Age (mo)</th>
                      <th className="px-3 py-3 font-semibold">Physical</th>
                      <th className="px-3 py-3 font-semibold">Screen</th>
                      <th className="px-3 py-3 font-semibold">Functional</th>
                      <th className="px-3 py-3 font-semibold">Resale (₹)</th>
                      <th className="px-3 py-3 font-semibold">Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredResaleRows.map((row, idx) => (
                      <tr key={idx} className="border-t border-hairline bg-white hover:bg-ivory/60">
                        <td className="px-3 py-2.5 font-medium text-forest">{row.brand}</td>
                        <td className="px-3 py-2.5 text-forest">{row.model}</td>
                        <td className="px-3 py-2.5 text-muted">{row.storage_gb} GB</td>
                        <td className="px-3 py-2.5 text-muted">{row.age_months}</td>
                        <td className="px-3 py-2.5 text-muted">{row.physical_condition}</td>
                        <td className="px-3 py-2.5 text-muted">{row.screen_condition}</td>
                        <td className="px-3 py-2.5 text-muted">{row.functional_status}</td>
                        <td className="px-3 py-2.5 font-semibold text-emerald-deep">
                          {inr(row.resale_price_inr)}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="rounded-full bg-emerald-soft px-2 py-0.5 text-[10px] font-semibold text-emerald-deep">
                            {row.data_source}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}

        {!loading && !error && tab === 'sandbox' && (
          <>
            <Disclaimer compact />

            <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
              <Card
                title="Illustrative Linear Records (12 rows)"
                subtitle={`${records.length} records · stateless retrain only`}
                action={
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn-ghost !px-3 !py-2 text-xs" onClick={addRow}>
                      + Add row
                    </button>
                    <button type="button" className="btn-ghost !px-3 !py-2 text-xs" onClick={reset} disabled={busy}>
                      Reset dataset
                    </button>
                  </div>
                }
              >
                <div className="max-h-[430px] overflow-auto rounded-lg border border-hairline">
                  <table className="w-full min-w-[400px] text-sm">
                    <thead className="sticky top-0 bg-emerald-soft/75 text-[10px] uppercase tracking-wider text-emerald-deep">
                      <tr>
                        <th className="px-3 py-3 text-left font-semibold">#</th>
                        <th className="px-3 py-3 text-left font-semibold">Age (yrs)</th>
                        <th className="px-3 py-3 text-left font-semibold">Storage (GB)</th>
                        <th className="px-3 py-3 text-left font-semibold">Price</th>
                        <th className="px-3 py-3" />
                      </tr>
                    </thead>
                    <tbody>
                      {records.map((row, index) => (
                        <tr key={index} className="border-t border-hairline bg-white">
                          <td className="px-3 py-2 text-xs text-muted">{index + 1}</td>
                          {['age', 'storage', 'price'].map((field) => (
                            <td key={field} className="px-2 py-2">
                              <input
                                type="number"
                                min={field === 'price' ? 1 : 0}
                                value={row[field]}
                                onChange={(event) => updateRow(index, field, event.target.value)}
                                aria-label={`Row ${index + 1} ${field}`}
                                className="w-full rounded border border-transparent bg-transparent px-2 py-1.5 text-sm outline-none focus:border-emerald focus:bg-white"
                              />
                            </td>
                          ))}
                          <td className="px-2 py-2 text-center">
                            <button
                              type="button"
                              onClick={() => setRecords((current) => current.filter((_, i) => i !== index))}
                              disabled={records.length <= 4}
                              className="text-lg leading-none text-muted transition-colors hover:text-red-700 disabled:opacity-30"
                              aria-label={`Remove row ${index + 1}`}
                            >
                              ×
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
                  <p className="text-xs text-muted">
                    At least 4 rows are needed for a train/test split.
                  </p>
                  <button
                    type="button"
                    className="btn-primary !px-5 !py-2.5 text-xs"
                    onClick={() => retrain()}
                    disabled={busy}
                  >
                    {busy ? 'Retraining…' : 'Retrain both linear models'}
                  </button>
                </div>
              </Card>

              <Card title="The data, visualised" subtitle="Price against age, separated by storage tier">
                <div className="h-[430px]">
                  <Scatter data={sandboxScatter} options={baseChartOptions} />
                </div>
              </Card>
            </div>

            <Card
              title="Regression lines from the linear sandbox"
              subtitle="Predictions generated by Normal Equation & Gradient Descent"
              action={
                <div className="flex flex-wrap gap-2">
                  {STORAGES.map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setStorage(value)}
                      className={`chip ${storage === value ? 'chip-active' : ''}`}
                    >
                      {value} GB
                    </button>
                  ))}
                </div>
              }
            >
              <div className="h-[320px]">
                <Line data={sandboxLine} options={baseChartOptions} />
              </div>
            </Card>

            {summary && (
              <Card title="What retraining changed" subtitle="Both methods use the same edited dataset and split">
                <div className="grid gap-6 lg:grid-cols-2">
                  {[
                    { id: 'normal_equation', label: 'Normal Equation' },
                    { id: 'gradient_descent', label: 'Gradient Descent' },
                  ].map((method) => (
                    <div key={method.id} className="rounded-lg border border-hairline bg-white p-5">
                      <div className="eyebrow">{method.label}</div>
                      <div className="mt-4 grid grid-cols-3 gap-3">
                        <MetricCard
                          label="b₀"
                          value={number(summary.algorithms[method.id].coefficients.intercept, 0)}
                        />
                        <MetricCard
                          label="b₁ · age"
                          value={number(summary.algorithms[method.id].coefficients.age, 1)}
                          accent
                        />
                        <MetricCard
                          label="b₂ · storage"
                          value={number(summary.algorithms[method.id].coefficients.storage, 2)}
                          accent
                        />
                      </div>
                      <div className="mt-4 grid grid-cols-3 gap-3">
                        {['mae', 'mse', 'rmse'].map((metric) => (
                          <MetricCard
                            key={metric}
                            label={metric.toUpperCase()}
                            value={number(summary.algorithms[method.id].metrics[metric], 0)}
                            hint={`before: ${number(baseline?.algorithms?.[method.id]?.metrics?.[metric] ?? 0, 0)}`}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-5 rounded-lg border border-hairline bg-ivory px-4 py-3 text-xs text-muted">
                  Current prediction at 2 years / {storage} GB:{' '}
                  <strong className="text-forest">{money(curves?.normal_equation?.prices?.[8])}</strong> illustrative units.
                </div>
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  )
}
