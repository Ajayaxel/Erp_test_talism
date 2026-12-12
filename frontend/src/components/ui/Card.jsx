export function Card({ title, action, children, className = '' }) {
  return (
    <section
      className={`rounded-2xl border border-subtle bg-surface p-5 sm:p-6 ${className}`}
    >
      {title || action ? (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title ? <h3 className="text-base font-semibold text-ink-primary">{title}</h3> : <div />}
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function StatStrip({ items = [] }) {
  return (
    <div className="grid grid-cols-2 divide-y divide-subtle overflow-hidden rounded-2xl border border-subtle bg-surface sm:grid-cols-3 lg:grid-cols-6 lg:divide-x lg:divide-y-0">
      {items.map((item) => (
        <div key={item.label} className="p-5">
          <p className="text-xs font-medium text-ink-secondary">{item.label}</p>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-ink-primary tabular-nums sm:text-3xl">
            {item.value}
          </p>
          {item.subtext ? (
            <div className="mt-2 flex items-center gap-1.5 text-xs text-ink-muted">
              <span>{item.subtext}</span>
              {item.highlight ? (
                <span className={`font-medium ${item.highlightClass || 'text-success'}`}>
                  {item.highlight}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
