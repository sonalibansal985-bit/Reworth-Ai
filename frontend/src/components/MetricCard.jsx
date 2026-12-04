export default function MetricCard({ label, value, hint, accent = false }) {
  return (
    <div className="rounded-lg border border-hairline bg-ivory/70 px-4 py-4">
      <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
        {label}
      </div>
      <div
        className={`mt-2 font-display text-2xl font-semibold ${
          accent ? 'text-emerald' : 'text-forest'
        }`}
      >
        {value}
      </div>
      {hint && <div className="mt-1 text-[11px] text-muted">{hint}</div>}
    </div>
  )
}
