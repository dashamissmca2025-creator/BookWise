export function FormField({ label, htmlFor, required = false, hint, error, children, className = '' }) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label htmlFor={htmlFor} className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
          {label}
          {required && <span className="text-status-error ml-0.5">*</span>}
        </label>
      )}
      {children}
      {hint && !error && <p className="text-xs text-ink-muted">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs font-medium text-status-error">
          {error}
        </p>
      )}
    </div>
  );
}

const controlBase =
  'w-full rounded-editorial border border-border-soft bg-surface-white px-3 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-forest focus:outline-none disabled:bg-surface-warm/60 disabled:cursor-not-allowed';

export function Input({ className = '', ...props }) {
  return <input className={`${controlBase} min-h-[42px] ${className}`} {...props} />;
}

export function Textarea({ rows = 3, className = '', ...props }) {
  return <textarea rows={rows} className={`${controlBase} ${className}`} {...props} />;
}

export function Select({ children, className = '', ...props }) {
  return (
    <select className={`${controlBase} min-h-[42px] ${className}`} {...props}>
      {children}
    </select>
  );
}

export function Checkbox({ id, label, checked, onChange, disabled = false, hint }) {
  return (
    <label
      htmlFor={id}
      className={`inline-flex items-start gap-2.5 text-sm text-ink-primary ${
        disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
      }`}
    >
      <input
        id={id}
        type="checkbox"
        checked={Boolean(checked)}
        onChange={onChange}
        disabled={disabled}
        className="mt-0.5 h-4 w-4 rounded border-border-soft text-brand-forest accent-brand-forest"
      />
      <span>
        <span className="font-medium">{label}</span>
        {hint && <span className="block text-xs text-ink-muted">{hint}</span>}
      </span>
    </label>
  );
}
