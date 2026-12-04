import { Link } from 'react-router-dom'
import { navigation } from './Navbar.jsx'

export default function Footer() {
  return (
    <footer className="mt-24 border-t border-hairline bg-white">
      <div className="container-rw grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <div className="font-display text-3xl font-semibold text-forest">
            ReWorth <span className="text-emerald">AI</span>
          </div>
          <p className="mt-3 font-display text-xl italic text-muted">
            Know the Worth. Understand the Value.
          </p>
          <p className="mt-4 max-w-md text-xs leading-relaxed text-muted">
            An explainable machine learning platform for estimating smartphone
            resale value in India (INR ₹) across Apple, Samsung, and OnePlus
            flagships, alongside an interactive Normal Equation vs. Gradient
            Descent experiment.
          </p>
        </div>

        <div>
          <div className="eyebrow">Explore</div>
          <ul className="mt-4 space-y-2 text-sm text-forest/80">
            {navigation.slice(1).map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="transition-colors hover:text-emerald">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <div className="eyebrow">Methodology</div>
          <ul className="mt-4 space-y-2 text-sm text-forest/80">
            <li>Ridge Regression &amp; Random Forest</li>
            <li>Normal Eq. vs. Gradient Descent</li>
            <li>Synthetic benchmark separated from genuine data</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-hairline bg-ivory/60">
        <div className="container-rw flex flex-col gap-2 py-5 text-[11px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} ReWorth AI · India Smartphone Resale ML</span>
          <span>Synthetic &amp; illustrative benchmark models — not verified live market transactions.</span>
        </div>
      </div>
    </footer>
  )
}
