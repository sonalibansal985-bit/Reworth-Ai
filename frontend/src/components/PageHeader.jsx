export default function PageHeader({ eyebrow, title, description, children }) {
  return (
    <div className="animate-fade-up border-b border-hairline bg-gradient-to-b from-white via-white to-ivory">
      <div className="container-rw flex flex-col gap-6 py-12 sm:py-14 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          {eyebrow && <div className="eyebrow">{eyebrow}</div>}
          <h1 className="mt-3 font-display text-4xl font-semibold leading-tight text-forest sm:text-5xl">
            {title}
          </h1>
          {description && (
            <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
              {description}
            </p>
          )}
        </div>
        {children && <div className="shrink-0">{children}</div>}
      </div>
    </div>
  )
}
