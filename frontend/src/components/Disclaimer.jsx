export default function Disclaimer({ compact = false, children }) {
  return (
    <div className={`disclaimer ${compact ? '!py-2.5' : ''}`} role="note">
      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-emerald/50 bg-white text-[9px] font-bold text-emerald-deep">
        i
      </span>
      <p>
        {children ||
          'Model outputs are trained on separated synthetic benchmark data (for the 7-feature Indian catalogue) and 12 illustrative records (for the linear regression experiment). They are not verified real-world market transactions.'}
      </p>
    </div>
  )
}
