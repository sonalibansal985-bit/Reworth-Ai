import { useEffect, useMemo, useRef, useState } from 'react'
import PageHeader from '../components/PageHeader.jsx'
import Card from '../components/Card.jsx'
import Disclaimer from '../components/Disclaimer.jsx'
import { api } from '../lib/api.js'

const SUGGESTIONS = [
  'Why did my phone receive this INR estimate?',
  'How do Ridge Regression and Random Forest compare on our data?',
  'How does a cracked screen affect resale value?',
  'Which brand retains value better in this benchmark?',
  'How do Normal Equation and Gradient Descent relate?',
]

export default function AskReworth() {
  const [status, setStatus] = useState(null)
  const [catalog, setCatalog] = useState(null)
  const [question, setQuestion] = useState('')
  const [includePhone, setIncludePhone] = useState(true)

  const [brandName, setBrandName] = useState('Apple')
  const [modelName, setModelName] = useState('iPhone 15')
  const [storageGb, setStorageGb] = useState(128)
  const [ageMonths, setAgeMonths] = useState(12)
  const [physicalCondition, setPhysicalCondition] = useState('Good')
  const [screenCondition, setScreenCondition] = useState('No Damage')
  const [functionalStatus, setFunctionalStatus] = useState('Fully Functional')

  const [messages, setMessages] = useState([])
  const [sending, setSending] = useState(false)
  const bottomRef = useRef(null)

  useEffect(() => {
    api.get('/api/test').then(setStatus).catch(() => setStatus({ status: 'error' }))
    api.get('/api/catalog').then(setCatalog).catch(() => {})
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [messages, sending])

  const brandModels = useMemo(() => {
    if (!catalog) return []
    return catalog.models.filter((item) => item.brand === brandName)
  }, [catalog, brandName])

  function changeBrand(nextBrand) {
    setBrandName(nextBrand)
    const first = catalog?.models?.find((item) => item.brand === nextBrand)
    if (first) setModelName(first.model)
  }

  async function ask(text) {
    const trimmed = (text || question).trim()
    if (!trimmed || sending) return
    setQuestion('')
    setMessages((current) => [...current, { role: 'user', text: trimmed }])
    setSending(true)
    try {
      const payload = { question: trimmed }
      if (includePhone) {
        payload.brand = brandName
        payload.model = modelName
        payload.storage_gb = Number(storageGb)
        payload.age_months = Number(ageMonths)
        payload.physical_condition = physicalCondition
        payload.screen_condition = screenCondition
        payload.functional_status = functionalStatus
        payload.resale_algorithm = 'random_forest'
      }
      const response = await api.post('/api/ask', payload)
      setMessages((current) => [
        ...current,
        { role: 'assistant', text: response.answer },
      ])
    } catch (err) {
      setMessages((current) => [
        ...current,
        { role: 'error', text: err.message },
      ])
    } finally {
      setSending(false)
    }
  }

  const available = status?.status === 'ready'

  return (
    <div>
      <PageHeader
        eyebrow="Page 05 · Assistant"
        title="Ask ReWorth"
        description="An AI assistant strictly grounded in backend predictions, Indian phone catalogue prices, and evaluation metrics."
      />

      <div className="container-rw grid gap-8 py-12 lg:grid-cols-[minmax(0,370px)_1fr]">
        <div className="animate-fade-up space-y-6">
          <Card>
            <div className="flex items-center justify-between">
              <div className="eyebrow">Assistant Status</div>
              <span
                className={`h-2.5 w-2.5 rounded-full ${available ? 'bg-emerald' : 'bg-muted/40'}`}
              />
            </div>
            <p className="mt-3 text-sm leading-relaxed text-forest/85">
              {available
                ? 'Gemini is connected. Every number in its reply comes from the trained backend pipelines.'
                : status?.status === 'error'
                  ? 'Could not reach the assistant status endpoint.'
                  : 'Gemini is not configured. Add GEMINI_API_KEY to .env to enable Ask ReWorth.'}
            </p>
            <div className="mt-4 rounded-lg border border-hairline bg-ivory px-4 py-2.5 text-[11px] text-muted">
              {status?.model || 'gemini-3.5-flash-lite'} · key stays server-side
            </div>
          </Card>

          <Card title="Attach Phone Context" subtitle="Sends your 7-feature valuation into the grounded prompt">
            <label className="flex cursor-pointer items-center gap-3 text-sm font-medium text-forest">
              <input
                type="checkbox"
                checked={includePhone}
                onChange={(event) => setIncludePhone(event.target.checked)}
                className="h-4 w-4 accent-[#047857]"
              />
              Include selected smartphone details
            </label>

            {includePhone && (
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label-rw" htmlFor="ask-brand">Brand</label>
                    <select
                      id="ask-brand"
                      value={brandName}
                      onChange={(e) => changeBrand(e.target.value)}
                      className="input-rw !py-2 !text-xs"
                    >
                      {(catalog?.brands || ['Apple', 'Samsung', 'OnePlus']).map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label-rw" htmlFor="ask-model">Model</label>
                    <select
                      id="ask-model"
                      value={modelName}
                      onChange={(e) => setModelName(e.target.value)}
                      className="input-rw !py-2 !text-xs"
                    >
                      {(brandModels.length ? brandModels : [{ model: modelName }]).map((m) => (
                        <option key={m.model} value={m.model}>{m.model}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label-rw" htmlFor="ask-storage">Storage</label>
                    <select
                      id="ask-storage"
                      value={storageGb}
                      onChange={(e) => setStorageGb(Number(e.target.value))}
                      className="input-rw !py-2 !text-xs"
                    >
                      <option value={128}>128 GB</option>
                      <option value={256}>256 GB</option>
                    </select>
                  </div>
                  <div>
                    <label className="label-rw" htmlFor="ask-months">Age (months)</label>
                    <input
                      id="ask-months"
                      type="number"
                      min="0"
                      max="60"
                      value={ageMonths}
                      onChange={(e) => setAgeMonths(Number(e.target.value))}
                      className="input-rw !py-2 !text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="label-rw" htmlFor="ask-phys">Physical</label>
                    <select
                      id="ask-phys"
                      value={physicalCondition}
                      onChange={(e) => setPhysicalCondition(e.target.value)}
                      className="input-rw !px-2 !py-2 !text-[11px]"
                    >
                      {(catalog?.physical_conditions || ['Like New', 'Good', 'Fair', 'Poor']).map((v) => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label-rw" htmlFor="ask-scr">Screen</label>
                    <select
                      id="ask-scr"
                      value={screenCondition}
                      onChange={(e) => setScreenCondition(e.target.value)}
                      className="input-rw !px-2 !py-2 !text-[11px]"
                    >
                      {(catalog?.screen_conditions || ['No Damage', 'Minor Scratches', 'Cracked']).map((v) => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label-rw" htmlFor="ask-func">Functional</label>
                    <select
                      id="ask-func"
                      value={functionalStatus}
                      onChange={(e) => setFunctionalStatus(e.target.value)}
                      className="input-rw !px-2 !py-2 !text-[11px]"
                    >
                      {(catalog?.functional_statuses || ['Fully Functional', 'Minor Issues', 'Major Issues']).map((v) => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}
          </Card>

          <Card title="Suggested Questions">
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => ask(item)}
                  disabled={sending}
                  className="chip text-left"
                >
                  {item}
                </button>
              ))}
            </div>
          </Card>

          <Disclaimer compact />
        </div>

        <Card className="animate-fade-up delay-1 !p-0">
          <div className="flex items-center justify-between border-b border-hairline px-6 py-5">
            <div>
              <div className="eyebrow">Conversation</div>
              <div className="mt-1 font-display text-2xl font-semibold text-forest">
                Ask ReWorth
              </div>
            </div>
            <span className="rounded-full bg-emerald-soft px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-deep">
              Pipeline-Grounded
            </span>
          </div>

          <div className="h-[460px] space-y-5 overflow-y-auto bg-ivory/60 px-6 py-7">
            {messages.length === 0 && (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <span className="font-display text-5xl text-emerald/30">R</span>
                <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
                  Ask why your smartphone received its INR estimate, how Ridge
                  and Random Forest compare, or how condition penalties affect
                  resale value.
                </p>
              </div>
            )}

            {messages.map((message, index) => (
              <div
                key={index}
                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-5 py-3.5 text-sm leading-relaxed ${
                    message.role === 'user'
                      ? 'bg-forest text-white'
                      : message.role === 'error'
                        ? 'border border-red-200 bg-red-50 text-red-900'
                        : 'border border-hairline bg-white text-forest shadow-soft'
                  }`}
                >
                  {message.text}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-xl border border-hairline bg-white px-5 py-3 text-xs text-muted">
                  <span className="h-2.5 w-2.5 animate-spin rounded-full border-2 border-emerald border-t-transparent" />
                  Reading pipeline metrics &amp; composing answer…
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault()
              ask()
            }}
            className="flex items-center gap-3 border-t border-hairline bg-white px-6 py-5"
          >
            <input
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Ask about your INR estimate, features, or models…"
              aria-label="Your question"
              className="input-rw flex-1"
            />
            <button type="submit" className="btn-primary !px-6" disabled={sending || !question.trim()}>
              Send
            </button>
          </form>
        </Card>
      </div>
    </div>
  )
}
