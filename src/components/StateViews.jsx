import { AlertTriangle, Clock, Inbox, Loader2 } from 'lucide-react';
import { Button } from './Button';

export function LoadingState({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-editorial border border-border-soft bg-surface-white py-12 px-4 text-center">
      <Loader2 className="h-7 w-7 animate-spin text-brand-forest" aria-hidden="true" />
      <p className="mt-3 text-sm text-ink-secondary">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title = 'Nothing here yet', description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-editorial border border-dashed border-border-soft bg-surface-white py-12 px-4 text-center">
      <div className="rounded-full bg-surface-warm p-3 text-brand-forest">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="mt-3 font-serif text-xl font-semibold text-ink-primary">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-ink-secondary">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = 'Unable to load data', message, onRetry }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-editorial border border-status-error/30 bg-surface-white py-10 px-4 text-center"
    >
      <AlertTriangle className="h-7 w-7 text-status-error" aria-hidden="true" />
      <h3 className="mt-3 font-serif text-xl font-semibold text-ink-primary">{title}</h3>
      {message && <p className="mt-1 max-w-lg text-sm text-ink-secondary">{message}</p>}
      {onRetry && (
        <Button variant="secondary" onClick={onRetry} className="mt-4">
          Try Again
        </Button>
      )}
    </div>
  );
}

export function PendingApprovalBanner({ title, description }) {
  return (
    <div className="flex items-start gap-3 rounded-editorial border border-accent-gold/50 bg-surface-warm p-4">
      <Clock className="h-5 w-5 shrink-0 text-brand-olive mt-0.5" aria-hidden="true" />
      <div className="text-sm">
        <p className="font-semibold text-ink-primary">{title}</p>
        <p className="mt-0.5 text-ink-secondary">{description}</p>
      </div>
    </div>
  );
}
