import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PhoneVisual from '../components/PhoneVisual.jsx'
import Disclaimer from '../components/Disclaimer.jsx'
import { api } from '../lib/api.js'
import { inr } from '../theme.js'

const perspectives = [
  {
    to: '/valuation',
    title: 'Phone Valuation',
    text: 'Select brand, model, storage, age in months, and three condition tiers for an instant INR prediction and step-by-step explanation.',
  },
  {
    to: '/model-arena',
    title: 'Model Arena',
    text: 'Compare Ridge Regression and Random Forest (MAE, RMSE, R², CV MAE) alongside the Normal Equation vs. Gradient Descent experiment.',
  },
  {
    to: '/time-machine',
    title: 'Time Machine',
    text: 'Explore how resale value depreciates month by month across 128 GB and 256 GB storage variants.',
  },
  {
    to: '/ask-reworth',
    title: 'Ask ReWorth',
    text: 'Ask an AI assistant grounded strictly in the backend catalogue, predictions, and evaluation metrics.',
  },
  {
    to: '/data-playground',
    title: 'Data Playground',
    text: 'Inspect the 7-feature Indian resale dataset, compare condition impacts, and experiment with the linear retrain sandbox.',
  },
]

export default function Home() {
  const [catalog, setCatalog] = useState(null)

  useEffect(() => {
    api.get('/api/catalog').then(setCatalog).catch(() => {})
  }, [])

  return (
    <div>
      <section className="container-rw grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
        <div className="animate-fade-up">
          <div className="flex items-center gap-3">
            <span className="h-px w-10 bg-emerald" />
            <span className="eyebrow">India Smartphone Resale Intelligence</span>
          </div>

          <h1 className="mt-6 font-display text-5xl font-semibold leading-[1.04] text-forest sm:text-6xl xl:text-[68px]">
            Know the Worth.
            <br />
            <span className="italic text-emerald">Understand the Value.</span>
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-muted">
            ReWorth AI turns seven real-world device attributes — brand, model,
            storage, age in months, physical wear, screen state, and functional
            health — into an explainable resale estimate in INR (₹), powered by
            Ridge Regression and Random Forest pipelines.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link to="/valuation" className="btn-primary">
              Start Valuation <span aria-hidden="true">→</span>
            </Link>
            <Link to="/model-arena" className="btn-ghost">
              Explore Model Arena
            </Link>
          </div>

          <div className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-hairline pt-7">
            {[
              ['03', 'flagship brands'],
              ['08', 'supported models'],
              ['07', 'input features'],
            ].map(([value, label]) => (
              <div key={label}>
                <div className="font-display text-3xl font-semibold text-emerald-deep">
                  {value}
                </div>
                <div className="mt-1 text-[11px] uppercase tracking-wider text-muted">
                  {label}
                </div>
              </div>
            ))}
          </div>
        </div>

        <PhoneVisual />
      </section>

      <section className="border-y border-hairline bg-white">
        <div className="container-rw grid gap-8 py-11 md:grid-cols-3">
          {[
            ['Finalized scope', 'Apple, Samsung & OnePlus · 128 GB / 256 GB'],
            ['ML comparison', 'Ridge Regression vs. Random Forest + OLS/GD'],
            ['Evaluation', 'MAE, RMSE, R² & 5-fold Cross-Validation MAE'],
          ].map(([label, value]) => (
            <div key={label} className="border-l-2 border-emerald/50 pl-5">
              <div className="eyebrow">{label}</div>
              <div className="mt-2 font-display text-xl font-semibold text-forest">
                {value}
              </div>
            </div>
          ))}
        </div>
      </section>

      {catalog?.models?.length > 0 && (
        <section className="container-rw pt-16">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="eyebrow">Supported Devices</div>
              <h2 className="mt-3 font-display text-3xl font-semibold text-forest sm:text-4xl">
                Eight Indian market flagships, ready to value.
              </h2>
            </div>
            <Link
              to="/valuation"
              className="text-xs font-semibold uppercase tracking-wider text-emerald hover:text-emerald-deep"
            >
              Value any model →
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {catalog.models.map((item) => (
              <Link
                key={item.model}
                to={`/valuation?brand=${encodeURIComponent(item.brand)}&model=${encodeURIComponent(item.model)}`}
                className="card-rw group flex flex-col justify-between overflow-hidden p-4 transition-all duration-300 hover:-translate-y-1 hover:border-emerald hover:shadow-lift"
              >
                <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-ivory">
                  <img
                    src={item.image}
                    alt={`${item.brand} ${item.model}`}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="mt-4">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald">
                    {item.brand}
                  </div>
                  <h3 className="mt-1 font-display text-2xl font-semibold text-forest">
                    {item.model}
                  </h3>
                  <p className="mt-1 text-xs text-muted line-clamp-1">{item.tagline}</p>
                  <div className="mt-3 flex items-center justify-between border-t border-hairline pt-2.5 text-[11px] text-muted">
                    <span>Launch 128 GB</span>
                    <span className="font-semibold text-forest">
                      {inr(item.launch_prices_inr['128'])}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="container-rw py-20">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="eyebrow">Explore ReWorth</div>
            <h2 className="mt-3 font-display text-4xl font-semibold text-forest sm:text-5xl">
              Six focused workspaces.
            </h2>
          </div>
          <p className="max-w-sm text-sm text-muted">
            Every estimate, metric, and curve is generated live by the FastAPI
            machine learning backend.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {perspectives.map((feature, index) => (
            <Link
              key={feature.to}
              to={feature.to}
              className="card-rw group flex min-h-[210px] flex-col justify-between p-7 transition-all duration-300 hover:-translate-y-1 hover:border-emerald hover:shadow-lift"
            >
              <span className="font-display text-3xl font-semibold text-emerald-soft transition-colors group-hover:text-emerald">
                0{index + 1}
              </span>
              <div>
                <h3 className="font-display text-2xl font-semibold text-forest">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {feature.text}
                </p>
              </div>
              <span className="mt-4 text-xs font-semibold uppercase tracking-wider text-emerald">
                Open workspace →
              </span>
            </Link>
          ))}

          <div className="flex min-h-[210px] flex-col justify-between rounded-xl border border-dashed border-emerald/35 bg-emerald-soft/45 p-7">
            <span className="font-display text-3xl font-semibold text-emerald">06</span>
            <div>
              <h3 className="font-display text-2xl font-semibold text-forest">
                Transparent by design
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                No battery-health guesswork, no manual purchase price entry, and
                strict separation between synthetic benchmark data and real
                observations.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="container-rw pb-10">
        <Disclaimer />
      </section>
    </div>
  )
}
