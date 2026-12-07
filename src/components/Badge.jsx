const TONES = {
  neutral: 'bg-surface-warm text-ink-secondary border-border-soft',
  success: 'bg-status-success/10 text-status-success border-status-success/30',
  warning: 'bg-accent-gold/15 text-ink-primary border-accent-gold/40',
  danger: 'bg-status-error/10 text-status-error border-status-error/30',
  forest: 'bg-brand-forest/10 text-brand-forest border-brand-forest/25',
};

export function Badge({ children, tone = 'neutral', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-editorial border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${TONES[tone] || TONES.neutral} ${className}`}
    >
      {children}
    </span>
  );
}

export function getStatusTone(status) {
  switch (status) {
    case 'published':
    case 'active':
    case 'paid':
    case 'delivered':
    case 'issued':
    case 'processed':
    case 'matched':
    case 'resolved':
    case 'success':
      return 'success';
    case 'pending':
    case 'created':
    case 'authorized':
    case 'confirmed':
    case 'processing':
    case 'packed':
    case 'shipped':
    case 'in_transit':
    case 'out_for_delivery':
    case 'draft':
    case 'warning':
      return 'warning';
    case 'cancelled':
    case 'expired':
    case 'failed':
    case 'mismatch':
    case 'archived':
    case 'inactive':
    case 'alert':
    case 'out_of_stock':
      return 'danger';
    case 'returned':
    case 'refunded':
    case 'partially_refunded':
    case 'credited':
      return 'forest';
    default:
      return 'neutral';
  }
}
