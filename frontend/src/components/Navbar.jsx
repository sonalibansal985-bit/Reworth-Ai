import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'

export const navigation = [
  { to: '/', label: 'Home', end: true },
  { to: '/valuation', label: 'Valuation' },
  { to: '/model-arena', label: 'Model Arena' },
  { to: '/time-machine', label: 'Time Machine' },
  { to: '/ask-reworth', label: 'Ask ReWorth' },
  { to: '/data-playground', label: 'Data Playground' },
]

function Brand() {
  return (
    <Link to="/" className="group flex items-center gap-3" aria-label="ReWorth AI home">
      <span className="flex h-9 w-9 items-center justify-center rounded-full border border-emerald/35 bg-emerald-soft/60 font-display text-lg font-semibold text-emerald-deep transition-colors group-hover:bg-emerald group-hover:text-white">
        R
      </span>
      <span className="leading-tight">
        <span className="block font-display text-xl font-semibold tracking-wide text-forest">
          ReWorth <span className="text-emerald">AI</span>
        </span>
        <span className="block text-[9px] font-semibold uppercase tracking-luxe text-muted">
          India Resale · ₹
        </span>
      </span>
    </Link>
  )
}

export default function Navbar() {
  const [open, setOpen] = useState(false)

  const linkClass = ({ isActive }) =>
    `relative py-2 text-[13px] font-medium tracking-wide transition-colors ${
      isActive
        ? 'font-semibold text-emerald-deep after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:rounded-full after:bg-emerald'
        : 'text-forest/75 hover:text-emerald-deep'
    }`

  return (
    <header className="sticky top-0 z-50 border-b border-hairline bg-ivory/95 backdrop-blur">
      <nav className="container-rw flex h-[74px] items-center justify-between">
        <Brand />

        <div className="hidden items-center gap-7 lg:flex">
          {navigation.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
              {item.label}
            </NavLink>
          ))}
        </div>

        <Link to="/valuation" className="btn-primary hidden !px-5 !py-2.5 text-xs sm:inline-flex">
          Start Valuation
        </Link>

        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-hairline bg-white text-forest lg:hidden"
          onClick={() => setOpen((value) => !value)}
          aria-label="Toggle navigation"
          aria-expanded={open}
        >
          <span className="text-lg leading-none">{open ? '×' : '☰'}</span>
        </button>
      </nav>

      {open && (
        <div className="border-t border-hairline bg-white lg:hidden">
          <div className="container-rw flex flex-col py-3">
            {navigation.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setOpen(false)}
                className={linkClass}
              >
                {item.label}
              </NavLink>
            ))}
            <Link
              to="/valuation"
              onClick={() => setOpen(false)}
              className="btn-primary mt-3 text-center text-xs"
            >
              Start Valuation
            </Link>
          </div>
        </div>
      )}
    </header>
  )
}
