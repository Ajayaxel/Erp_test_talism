export function Input({ label, error, className = '', ...props }) {
  return (
    <label className="block space-y-1.5">
      {label ? <span className="block text-xs font-medium text-ink-secondary">{label}</span> : null}
      <input
        className={`h-10 w-full rounded-xl border border-subtle bg-surface px-3.5 text-sm text-ink-primary placeholder:text-ink-muted transition focus:border-lavender focus:outline-none focus:ring-2 focus:ring-lavender/20 ${
          error ? 'border-danger' : ''
        } ${className}`}
        {...props}
      />
      {error ? <span className="block text-xs text-danger">{error}</span> : null}
    </label>
  );
}

export function Select({ label, error, children, className = '', ...props }) {
  return (
    <label className="block space-y-1.5">
      {label ? <span className="block text-xs font-medium text-ink-secondary">{label}</span> : null}
      <select
        className={`h-10 w-full rounded-xl border border-subtle bg-surface px-3 text-sm text-ink-primary transition focus:border-lavender focus:outline-none focus:ring-2 focus:ring-lavender/20 ${
          error ? 'border-danger' : ''
        } ${className}`}
        {...props}
      >
        {children}
      </select>
      {error ? <span className="block text-xs text-danger">{error}</span> : null}
    </label>
  );
}

export function Textarea({ label, error, className = '', ...props }) {
  return (
    <label className="block space-y-1.5">
      {label ? <span className="block text-xs font-medium text-ink-secondary">{label}</span> : null}
      <textarea
        className={`w-full rounded-xl border border-subtle bg-surface p-3.5 text-sm text-ink-primary placeholder:text-ink-muted transition focus:border-lavender focus:outline-none focus:ring-2 focus:ring-lavender/20 ${
          error ? 'border-danger' : ''
        } ${className}`}
        {...props}
      />
      {error ? <span className="block text-xs text-danger">{error}</span> : null}
    </label>
  );
}
