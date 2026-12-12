const VARIANTS = {
  primary: 'bg-brand text-surface hover:bg-brand-hover shadow-xs',
  secondary: 'border border-subtle bg-surface text-ink-primary hover:bg-surface-muted',
  soft: 'bg-brand-soft text-brand hover:bg-brand-soft/80',
  danger: 'bg-danger text-surface hover:opacity-90',
  ghost: 'text-ink-secondary hover:bg-surface-muted hover:text-ink-primary',
};

const SIZES = {
  sm: 'h-8 px-3 text-xs rounded-lg',
  md: 'h-10 px-4 text-sm rounded-xl',
  lg: 'h-11 px-5 text-sm rounded-xl',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  disabled = false,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-brand/30 disabled:cursor-not-allowed disabled:opacity-50 ${
        VARIANTS[variant] || VARIANTS.primary
      } ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
