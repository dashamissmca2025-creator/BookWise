export function Card({ title, subtitle, actions, children, className = '', bodyClassName = '' }) {
  return (
    <section className={`rounded-editorial border border-border-soft bg-surface-white shadow-card ${className}`}>
      {(title || subtitle || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border-soft px-5 py-4">
          <div>
            {title && <h2 className="font-serif text-xl font-semibold text-ink-primary">{title}</h2>}
            {subtitle && <p className="text-xs text-ink-secondary mt-0.5">{subtitle}</p>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={`p-5 ${bodyClassName}`}>{children}</div>
    </section>
  );
}

export function StatCard({ label, value, helper, icon: Icon, tone = 'default' }) {
  const accentClass =
    tone === 'warning'
      ? 'border-l-4 border-l-accent-gold'
      : tone === 'danger'
        ? 'border-l-4 border-l-status-error'
        : tone === 'success'
          ? 'border-l-4 border-l-status-success'
          : 'border-l-4 border-l-brand-forest';

  return (
    <div className={`rounded-editorial border border-border-soft bg-surface-white p-4 shadow-card ${accentClass}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{label}</p>
          <p className="mt-1.5 text-2xl font-semibold text-ink-primary truncate">{value}</p>
          {helper && <p className="mt-1 text-xs text-ink-secondary">{helper}</p>}
        </div>
        {Icon && (
          <div className="rounded-editorial bg-surface-warm p-2.5 text-brand-forest shrink-0">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        )}
      </div>
    </div>
  );
}
