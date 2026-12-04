export function Loading({ label = 'Computing with the trained ML pipeline…' }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-hairline bg-white px-5 py-4 text-sm text-muted">
      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-emerald border-t-transparent" />
      {label}
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="rounded-lg border border-red-200 bg-red-50/70 px-5 py-4 text-sm text-red-900">
      <p className="font-semibold">Unable to complete request</p>
      <p className="mt-1 text-xs opacity-85">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-ghost mt-3 !py-1.5 text-xs">
          Try again
        </button>
      )}
    </div>
  )
}
