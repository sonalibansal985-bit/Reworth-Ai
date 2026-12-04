import { useEffect, useMemo, useState } from 'react'
import PageHeader from '../components/PageHeader.jsx'
import Card from '../components/Card.jsx'
import MetricCard from '../components/MetricCard.jsx'
import Disclaimer from '../components/Disclaimer.jsx'
import { ErrorState, Loading } from '../components/StateViews.jsx'
import { Line } from '../components/charts.js'
import { api } from '../lib/api.js'
import { baseChartOptions, brand, chartFont, inr, number } from '../theme.js'

const ALGORITHMS = [
  { id: 'random_forest', label: 'Random Forest' },
  { id: 'ridge', label: 'Ridge Regression' },
]

export default function TimeMachine() {
  const [catalog, setCatalog] = useState(null)
  const [brandName, setBrandName] = useState('Apple')
  const [modelName, setModelName] = useState('iPhone 15')
  const [physicalCondition, setPhysicalCondition] = useState('Good')
  const [screenCondition, setScreenCondition] = useState('No Damage')
  const [functionalStatus, setFunctionalStatus] = useState('Fully Functional')
  const [algorithm, setAlgorithm] = useState('random_forest')
  const [months, setMonths] = useState(12)

  const [curve, setCurve] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/api/catalog').then(setCatalog).catch((err) => setError(err.message))
  }, [])

  const brandModels = useMemo(() => {
    if (!catalog) return []
    return catalog.models.filter((item) => item.brand === brandName)
  }, [catalog, brandName])

  const selectedSpec = useMemo(() => {
    return catalog?.models?.find((item) => item.model === modelName) || null
  }, [catalog, modelName])

  function changeBrand(nextBrand) {
    setBrandName(nextBrand)
    const first = catalog?.models?.find((item) => item.brand === nextBrand)
    if (first) setModelName(first.model)
  }

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    const params = new URLSearchParams({
      brand: brandName,
      model: modelName,
      physical_condition: physicalCondition,
      screen_condition: screenCondition,
      functional_status: functionalStatus,
      algorithm,
      max_months: '48',
      step_months: '3',
    })
    api
      .get(`/api/v2/curve?${params.toString()}`)
      .then((data) => {
        if (active) setCurve(data)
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
  }, [brandName, modelName, physicalCondition, screenCondition, functionalStatus, algorithm])

  const pointIndex = Math.max(0, Math.min(16, Math.round(Number(months) / 3)))
  const price128 = curve?.series?.['128']?.[pointIndex]
  const price256 = curve?.series?.['256']?.[pointIndex]
  const launch128 = curve?.launch_prices_inr?.['128']
  const retention128 = price128 && launch128 ? (price128 / launch128) * 100 : null

  const chartData = curve
    ? {
        labels: curve.months.map((m) => `${m}m`),
        datasets: [
          {
            label: '256 GB Variant',
            data: curve.series['256'],
            borderColor: brand.forest,
            backgroundColor: 'rgba(18, 60, 50, 0.08)',
            borderWidth: 2.2,
            pointRadius: curve.months.map((_, idx) => (idx === pointIndex ? 6 : 2)),
            pointBackgroundColor: brand.forest,
            fill: false,
            tension: 0.25,
          },
          {
            label: '128 GB Variant',
            data: curve.series['128'],
            borderColor: brand.emerald,
            backgroundColor: 'rgba(4, 120, 87, 0.12)',
            borderWidth: 2.5,
            pointRadius: curve.months.map((_, idx) => (idx === pointIndex ? 6 : 2)),
            pointBackgroundColor: brand.emerald,
            fill: true,
            tension: 0.25,
          },
        ],
      }
    : { labels: [], datasets: [] }

  const chartOptions = {
    ...baseChartOptions,
    plugins: {
      ...baseChartOptions.plugins,
      tooltip: {
        ...baseChartOptions.plugins.tooltip,
        callbacks: {
          label: (ctx) => ` ${ctx.dataset.label}: ${inr(ctx.parsed.y)}`,
        },
      },
    },
    scales: {
      x: {
        ...baseChartOptions.scales.x,
        title: { display: true, text: 'Device age (months)', color: brand.muted, font: chartFont },
      },
      y: {
        ...baseChartOptions.scales.y,
        ticks: { ...chartFont, color: brand.muted, callback: (v) => inr(v) },
      },
    },
  }

  return (
    <div>
      <PageHeader
        eyebrow="Page 04 · Time Machine"
        title="Explore resale depreciation over time"
        description="Scrub across 0 to 48 months to compare 128 GB and 256 GB resale curves across supported models and condition profiles."
      />

      <div className="container-rw grid gap-8 py-12 lg:grid-cols-[minmax(0,380px)_1fr]">
        <div className="animate-fade-up space-y-6">
          <Card>
            <div className="eyebrow">Device Selection</div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {(catalog?.brands || ['Apple', 'Samsung', 'OnePlus']).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => changeBrand(b)}
                  className={`rounded-lg border px-2 py-2 text-xs font-semibold transition-all ${
                    brandName === b
                      ? 'border-emerald bg-emerald text-white'
                      : 'border-hairline bg-white text-forest hover:border-emerald'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>

            <div className="mt-4">
              <label className="label-rw" htmlFor="tm-model">Model</label>
              <select
                id="tm-model"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                className="input-rw"
              >
                {brandModels.map((item) => (
                  <option key={item.model} value={item.model}>
                    {item.model}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-5 grid gap-3">
              <div>
                <label className="label-rw" htmlFor="tm-phys">Physical condition</label>
                <select
                  id="tm-phys"
                  value={physicalCondition}
                  onChange={(e) => setPhysicalCondition(e.target.value)}
                  className="input-rw !py-2.5"
                >
                  {(catalog?.physical_conditions || ['Like New', 'Good', 'Fair', 'Poor']).map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-rw" htmlFor="tm-screen">Screen</label>
                  <select
                    id="tm-screen"
                    value={screenCondition}
                    onChange={(e) => setScreenCondition(e.target.value)}
                    className="input-rw !py-2.5 !text-xs"
                  >
                    {(catalog?.screen_conditions || ['No Damage', 'Minor Scratches', 'Cracked']).map((v) => (
                      <option key={v} value={v}>{v}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label-rw" htmlFor="tm-func">Functional</label>
                  <select
                    id="tm-func"
                    value={functionalStatus}
                    onChange={(e) => setFunctionalStatus(e.target.value)}
                    className="input-rw !py-2.5 !text-xs"
                  >
                    {(catalog?.functional_statuses || ['Fully Functional', 'Minor Issues', 'Major Issues']).map((v) => (
                      <option key={v} value={v}>{v}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="mt-6">
              <span className="label-rw">Model Engine</span>
              <div className="flex flex-wrap gap-2">
                {ALGORITHMS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setAlgorithm(m.id)}
                    className={`chip ${algorithm === m.id ? 'chip-active' : ''}`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-7">
              <div className="flex items-baseline justify-between">
                <label className="label-rw !mb-0" htmlFor="tm-months">Device age</label>
                <span className="font-display text-2xl font-semibold text-emerald-deep">
                  {months} months
                </span>
              </div>
              <input
                id="tm-months"
                type="range"
                min="0"
                max="48"
                step="3"
                value={months}
                onChange={(e) => setMonths(Number(e.target.value))}
                className="mt-4 w-full"
              />
              <div className="mt-1.5 flex justify-between text-[10px] text-muted">
                <span>0 mo</span>
                <span>24 mo</span>
                <span>48 mo</span>
              </div>
            </div>
          </Card>

          <Disclaimer compact />
        </div>

        <div className="animate-fade-up delay-1 space-y-6">
          {error && <ErrorState message={error} />}
          {loading && <Loading label="Generating depreciation curves…" />}

          {selectedSpec && (
            <Card className="!p-5">
              <div className="flex items-center gap-4">
                <img
                  src={selectedSpec.image}
                  alt={selectedSpec.model}
                  className="h-16 w-16 rounded-lg border border-hairline bg-ivory object-cover"
                />
                <div className="flex-1">
                  <div className="eyebrow">{brandName} · {ALGORITHMS.find((a) => a.id === algorithm)?.label}</div>
                  <div className="font-display text-2xl font-semibold text-forest">
                    {modelName} at {months} months
                  </div>
                </div>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <MetricCard
                  label="128 GB Estimate"
                  value={price128 !== undefined ? inr(price128) : '—'}
                  hint={launch128 ? `Launch: ${inr(launch128)}` : undefined}
                  accent
                />
                <MetricCard
                  label="256 GB Estimate"
                  value={price256 !== undefined ? inr(price256) : '—'}
                  hint={curve?.launch_prices_inr?.['256'] ? `Launch: ${inr(curve.launch_prices_inr['256'])}` : undefined}
                />
                <MetricCard
                  label="128 GB Value Retained"
                  value={retention128 !== null ? `${number(retention128, 1)}%` : '—'}
                  hint="vs. catalogue launch"
                  accent
                />
              </div>
            </Card>
          )}

          <Card
            title="128 GB vs. 256 GB Resale Trajectory"
            subtitle="Predicted INR values sampled every 3 months from 0 to 48 months"
          >
            <div className="h-[340px]">
              {curve && <Line data={chartData} options={chartOptions} />}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
