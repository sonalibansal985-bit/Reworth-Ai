// Studio smartphone hero visual using local front-and-rear studio photography.
export default function PhoneVisual() {
  return (
    <div className="relative mx-auto w-full max-w-[520px] animate-fade-up delay-2">
      <div className="pointer-events-none absolute -inset-4 rounded-[2.25rem] border border-emerald/15" />
      <div className="pointer-events-none absolute inset-3 rounded-[1.75rem] border border-emerald-soft" />

      <div className="relative overflow-hidden rounded-[1.75rem] border border-hairline bg-ivory shadow-lift">
        <img
          src="/images/hero-silver-smartphone.png"
          alt="Premium silver smartphone shown from front and rear in a warm ivory studio setting"
          className="h-auto w-full object-cover transition-transform duration-700 hover:scale-[1.02]"
        />

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline bg-white/95 px-5 py-3.5 backdrop-blur">
          <div className="flex items-center gap-2.5">
            <span className="h-2 w-2 rounded-full bg-emerald" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-forest">
              Apple · Samsung · OnePlus
            </span>
          </div>
          <span className="rounded-full bg-emerald-soft px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-deep">
            7-Feature INR Pipeline
          </span>
        </div>
      </div>
    </div>
  )
}
