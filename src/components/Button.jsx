import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary:
    'bg-brand-forest text-surface-ivory hover:bg-brand-forest-deep border border-brand-forest disabled:opacity-60',
  secondary:
    'bg-surface-white text-ink-primary border border-border-soft hover:bg-surface-warm disabled:opacity-60',
  outline:
    'bg-transparent text-brand-forest border border-brand-forest hover:bg-brand-forest/5 disabled:opacity-60',
  danger:
    'bg-status-error text-surface-white border border-status-error hover:opacity-90 disabled:opacity-60',
  ghost: 'bg-transparent text-ink-secondary hover:bg-surface-warm hover:text-ink-primary border border-transparent',
};

const SIZES = {
  sm: 'h-9 px-3 text-xs',
  md: 'h-11 px-4 text-sm',
  lg: 'h-12 px-5 text-sm',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-editorial font-medium transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-forest cursor-pointer disabled:cursor-not-allowed ${VARIANTS[variant] || VARIANTS.primary} ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
