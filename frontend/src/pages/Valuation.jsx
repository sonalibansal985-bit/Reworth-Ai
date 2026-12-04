import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import PageHeader from '../components/PageHeader.jsx'
import Card from '../components/Card.jsx'
import Disclaimer from '../components/Disclaimer.jsx'
import { ErrorState, Loading } from '../components/StateViews.jsx'
import { api } from '../lib/api.js'
import { inr } from '../theme.js'

const ALGORITHMS = [
  { id: 'random_forest', label: 'Random Forest', short: 'Non-linear ensemble (220 trees)' },
  { id: 'ridge', label: 'Ridge Regression', short: 'L2-regularized linear model' },
]

export default function Valuation() {
  const [searchParams] = useSearchParams()
  const [catalog, setCatalog] = useState(null)
  const [brandName, setBrandName] = useState(searchParams.get('brand') || 'Apple')
  const [modelName, setModelName] = useState(searchParams.get('model') || 'iPhone 15')
  const [storageGb, setStorageGb] = useState(128)
  const [ageMonths, setAgeMonths] = useState(12)
  const [physicalCondition, setPhysicalCondition] = useState('Good')
  const [screenCondition, setScreenCondition] = useState('No Damage')
  const [functionalStatus, setFunctionalStatus] = useState('Fully Functional')
  const [algorithm, setAlgorithm] = useState('random_forest')

  const [result, setResult] = useState(null)
  const [loadingCatalog, setLoadingCatalog] = useState(true)
  const [predicting, setPredicting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .get('/api/catalog')
      .then((data) => {
        setCatalog(data)
        const paramBrand = searchParams.get('brand')
        const paramModel = searchParams.get('model')
        if (paramModel && data.models.some((m) => m.model === paramModel)) {
          const found = data.models.find((m) => m.model === paramModel)
          setBrandName(found.brand)
          setModelName(found.model)
        } else if (paramBrand && data.brands.includes(paramBrand)) {
          setBrandName(paramBrand)
          const first = data.models.find((m) => m.brand === paramBrand)
          if (first) setModelName(first.model)
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoadingCatalog(false))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const brandModels = useMemo(() => {
    if (!catalog) return []
    return catalog.models.filter((item) => item.brand === brandName)
  }, [catalog, brandName])

  const selectedSpec = useMemo(() => {
    return catalog?.models?.find((item) => item.model === modelName) || null
  }, [catalog, modelName])

  function handleBrandChange(nextBrand) {
    setBrandName(nextBrand)
    const first = catalog?.models?.find((item) => item.brand === nextBrand)
    if (first) setModelName(first.model)
  }

  async function runPrediction(event) {
    if (event) event.preventDefault()
    setPredicting(true)
    setError('')
    try {
      const response = await api.post('/api/v2/predict', {
        brand: brandName,
        model: modelName,
        storage_gb: Number(storageGb),
        age_months: Number(ageMonths),
        physical_condition: physicalCondition,
        screen_condition: screenCondition,
        functional_status: functionalStatus,
        algorithm,
      })
      setResult(response)
    } catch (err) {
      setError(err.message)
    } finally {
      setPredicting(false)
    }
  }

  async function switchAlgorithm(nextAlgorithm) {
    setAlgorithm(nextAlgorithm)
    if (!result) return
    setPredicting(true)
    setError('')
    try {
      const response = await api.post('/api/v2/predict', {
        brand: brandName,
        model: modelName,
        storage_gb: Number(storageGb),
        age_months: Number(ageMonths),
        physical_condition: physicalCondition,
        screen_condition: screenCondition,
        functional_status: functionalStatus,
        algorithm: nextAlgorithm,
      })
      setResult(response)
    } catch (err) {
      setError(err.message)
    } finally {
      setPredicting(false)
    }
  }

  const contributions = result?.explanation?.contributions || []
  const maxAbsContribution = contributions.reduce(
    (max, item) => Math.max(max, Math.abs(item.delta_inr)),
    1,
  )

  return (
    <div>
      <PageHeader
        eyebrow="Page 02 · Smartphone Valuation"
        title="Estimate your smartphone’s resale value"
        description="Configure all seven device attributes below. Catalogue launch pricing is looked up automatically — no purchase price or battery health required."
      />

      <div className="container-rw py-12">
        {loadingCatalog ? (
          <Loading label="Loading smartphone catalogue…" />
        ) : (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,440px)_1fr]">
            <form onSubmit={runPrediction} className="card-rw animate-fade-up h-fit p-7">
              <div className="eyebrow">1. Brand &amp; Model</div>

              <div className="mt-4 grid grid-cols-3 gap-2">
                {(catalog?.brands || []).map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => handleBrandChange(b)}
                    className={`rounded-lg border px-3 py-2.5 text-xs font-semibold transition-all ${
                      brandName === b
                        ? 'border-emerald bg-emerald text-white shadow-soft'
                        : 'border-hairline bg-white text-forest hover:border-emerald hover:bg-emerald-soft/40'
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>

              <div className="mt-5">
                <label className="label-rw" htmlFor="phone-model">
                  2. Phone Model
                </label>
                <div className="grid gap-2">
                  {brandModels.map((item) => (
                    <button
                      key={item.model}
                      type="button"
                      onClick={() => setModelName(item.model)}
                      className={`flex items-center gap-3.5 rounded-lg border p-2.5 text-left transition-all ${
                        modelName === item.model
                          ? 'border-emerald bg-emerald-soft/50 ring-1 ring-emerald/40'
                          : 'border-hairline bg-white hover:border-emerald/50'
                      }`}
                    >
                      <img
                        src={item.image}
                        alt={item.model}
                        className="h-12 w-12 shrink-0 rounded-md bg-ivory object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-forest">{item.model}</div>
                        <div className="truncate text-[11px] text-muted">{item.tagline}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-6">
                <span className="label-rw">3. Storage Capacity</span>
                <div className="grid grid-cols-2 gap-2.5">
                  {(catalog?.storage_options || [128, 256]).map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setStorageGb(size)}
                      className={`rounded-lg border px-4 py-2.5 text-xs font-semibold transition-all ${
                        Number(storageGb) === size
                          ? 'border-emerald bg-emerald text-white'
                          : 'border-hairline bg-white text-forest hover:border-emerald'
                      }`}
                    >
                      {size} GB
                      {selectedSpec?.launch_prices_inr?.[String(size)] && (
                        <span className="ml-1.5 opacity-75">
                          · {inr(selectedSpec.launch_prices_inr[String(size)])}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-6">
                <div className="flex items-baseline justify-between">
                  <label className="label-rw !mb-0" htmlFor="age-months">
                    4. Device Age (Months)
                  </label>
                  <span className="font-display text-2xl font-semibold text-emerald-deep">
                    {ageMonths} mo
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-4">
                  <input
                    id="age-months"
                    type="range"
                    min="0"
                    max="48"
                    step="1"
                    value={ageMonths}
                    onChange={(event) => setAgeMonths(Number(event.target.value))}
                    className="w-full"
                  />
                  <input
                    type="number"
                    min="0"
                    max="60"
                    step="1"
                    value={ageMonths}
                    onChange={(event) => setAgeMonths(Number(event.target.value))}
                    aria-label="Device age in months"
                    className="input-rw w-20 !px-2 !py-2 text-center"
                  />
                </div>
                <div className="mt-1.5 flex justify-between text-[10px] text-muted">
                  <span>0 months</span>
                  <span>24 months</span>
                  <span>48 months</span>
                </div>
              </div>

              <div className="mt-6">
                <span className="label-rw">5. Physical Condition</span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(catalog?.physical_conditions || []).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setPhysicalCondition(option)}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-all ${
                        physicalCondition === option
                          ? 'border-emerald bg-emerald-soft text-emerald-deep font-semibold'
                          : 'border-hairline bg-white text-forest hover:border-emerald/60'
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5">
                <span className="label-rw">6. Screen Condition</span>
                <div className="grid grid-cols-3 gap-2">
                  {(catalog?.screen_conditions || []).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setScreenCondition(option)}
                      className={`rounded-lg border px-2 py-2 text-xs font-medium transition-all ${
                        screenCondition === option
                          ? 'border-emerald bg-emerald-soft text-emerald-deep font-semibold'
                          : 'border-hairline bg-white text-forest hover:border-emerald/60'
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5">
                <span className="label-rw">7. Functional Status</span>
                <div className="grid grid-cols-3 gap-2">
                  {(catalog?.functional_statuses || []).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setFunctionalStatus(option)}
                      className={`rounded-lg border px-2 py-2 text-xs font-medium transition-all ${
                        functionalStatus === option
                          ? 'border-emerald bg-emerald-soft text-emerald-deep font-semibold'
                          : 'border-hairline bg-white text-forest hover:border-emerald/60'
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-6">
                <span className="label-rw">Regression Algorithm</span>
                <div className="grid grid-cols-2 gap-2 rounded-lg border border-hairline bg-ivory p-1.5">
                  {ALGORITHMS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => switchAlgorithm(item.id)}
                      className={`rounded-md px-3 py-2 text-left transition-all ${
                        algorithm === item.id
                          ? 'bg-white shadow-soft ring-1 ring-emerald/40'
                          : 'hover:bg-white/60'
                      }`}
                    >
                      <span className="block text-xs font-semibold text-forest">{item.label}</span>
                      <span className="mt-0.5 block text-[10px] text-muted">{item.short}</span>
                    </button>
                  ))}
                </div>
              </div>

              <button type="submit" className="btn-primary mt-7 w-full" disabled={predicting}>
                {predicting ? 'Calculating INR Valuation…' : 'Predict Resale Value'}
              </button>
            </form>

            <div className="animate-fade-up delay-1 space-y-6">
              {error && <ErrorState message={error} onRetry={() => setError('')} />}
              {predicting && <Loading label="Running 7-feature pipeline…" />}

              {selectedSpec && (
                <Card className="!p-5">
                  <div className="flex flex-col items-center gap-5 sm:flex-row">
                    <div className="h-28 w-28 shrink-0 overflow-hidden rounded-xl border border-hairline bg-ivory">
                      <img
                        src={selectedSpec.image}
                        alt={`${selectedSpec.brand} ${selectedSpec.model}`}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="flex-1 text-center sm:text-left">
                      <div className="eyebrow">{selectedSpec.brand} · {selectedSpec.release_year}</div>
                      <h2 className="mt-1 font-display text-3xl font-semibold text-forest">
                        {selectedSpec.model} · {storageGb} GB
                      </h2>
                      <p className="mt-1 text-xs text-muted">{selectedSpec.tagline}</p>
                      <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
                        <span className="rounded-full bg-emerald-soft px-3 py-1 text-[11px] font-medium text-emerald-deep">
                          Catalogue launch: {inr(selectedSpec.launch_prices_inr[String(storageGb)])}
                        </span>
                        <span className="rounded-full border border-hairline bg-ivory px-3 py-1 text-[11px] text-forest">
                          {ageMonths} months · {physicalCondition} · {screenCondition}
                        </span>
                      </div>
                    </div>
                  </div>
                </Card>
              )}

              <Card>
                <div className="eyebrow">Estimated Resale Value (INR)</div>
                {result ? (
                  <>
                    <div className="mt-3 flex flex-wrap items-baseline gap-4">
                      <div className="font-display text-6xl font-semibold tracking-tight text-forest sm:text-7xl">
                        {inr(result.predicted_price_inr)}
                      </div>
                      <span className="rounded-full bg-emerald-soft px-3.5 py-1 text-xs font-semibold text-emerald-deep">
                        {result.retention_pct}% of launch price
                      </span>
                    </div>
                    <div className="mt-2 text-xs text-muted">
                      Predicted by {ALGORITHMS.find((a) => a.id === result.algorithm)?.label} · Estimated depreciation from launch: {inr(result.depreciation_inr)}
                    </div>

                    <div className="mt-8 border-t border-hairline pt-6">
                      <div className="eyebrow">Model-Derived INR Explanation</div>
                      <p className="mt-1 text-xs text-muted">
                        Sequential step impacts computed directly from the trained{' '}
                        {ALGORITHMS.find((a) => a.id === result.algorithm)?.label} pipeline starting at a 0-month, 128 GB, Like New baseline.
                      </p>

                      <div className="mt-5 space-y-4">
                        {contributions.map((item) => {
                          const widthPct = Math.max(
                            4,
                            Math.min(100, (Math.abs(item.delta_inr) / maxAbsContribution) * 100),
                          )
                          const barColor = item.is_base
                            ? 'bg-forest'
                            : item.delta_inr >= 0
                              ? 'bg-emerald'
                              : 'bg-amber-600'
                          return (
                            <div key={item.label}>
                              <div className="flex items-baseline justify-between text-xs">
                                <span className="font-medium text-forest">{item.label}</span>
                                <span
                                  className={`font-semibold ${
                                    item.is_base
                                      ? 'text-forest'
                                      : item.delta_inr >= 0
                                        ? 'text-emerald-deep'
                                        : 'text-amber-700'
                                  }`}
                                >
                                  {item.is_base
                                    ? inr(item.delta_inr)
                                    : `${item.delta_inr >= 0 ? '+' : '−'}${inr(Math.abs(item.delta_inr))}`}
                                </span>
                              </div>
                              <div className="mt-2 h-2 w-full rounded-full bg-ivory">
                                <div
                                  className={`h-2 rounded-full transition-all duration-500 ${barColor}`}
                                  style={{ width: `${widthPct}%` }}
                                />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="mt-4 flex min-h-[250px] flex-col items-center justify-center rounded-xl border border-dashed border-hairline bg-ivory/70 p-6 text-center">
                    <span className="font-display text-5xl text-emerald/35">₹</span>
                    <p className="mt-3 max-w-sm text-sm text-muted">
                      Select your phone’s seven attributes on the left and click{' '}
                      <strong className="text-forest">Predict Resale Value</strong>{' '}
                      to compute an explainable INR valuation.
                    </p>
                  </div>
                )}
              </Card>

              {result && (
                <Card
                  title="Ridge Regression vs. Random Forest"
                  subtitle="Both models evaluated on your exact seven-feature configuration"
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    {ALGORITHMS.map((item) => {
                      const val = result.all_predictions_inr[item.id]
                      const active = result.algorithm === item.id
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => switchAlgorithm(item.id)}
                          className={`rounded-xl border p-5 text-left transition-all ${
                            active
                              ? 'border-emerald bg-emerald-soft/45 ring-1 ring-emerald/30'
                              : 'border-hairline bg-white hover:border-emerald/60'
                          }`}
                        >
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                            {item.label}
                          </div>
                          <div className="mt-2 font-display text-3xl font-semibold text-forest">
                            {inr(val)}
                          </div>
                          <div className="mt-2 text-[11px] font-medium text-emerald-deep">
                            {active ? 'Selected for explanation' : 'Inspect breakdown →'}
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </Card>
              )}

              <Disclaimer compact />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
