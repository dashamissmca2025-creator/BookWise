import { useCallback, useEffect, useState } from 'react';
import { Copy, Ticket } from 'lucide-react';
import { fetchPublicActiveOffers } from '@/services/storefrontService';
import { useToast } from '@/context/ToastContext';
import { formatDateIST, formatINR } from '@/lib/formatters';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';

export function OffersPage() {
  const toast = useToast();
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setOffers(await fetchPublicActiveOffers());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const copyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success('Coupon copied', `Use code ${code} at checkout.`);
    } catch {
      toast.info('Coupon code', code);
    }
  };

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-8 lg:px-12">
      <div className="border-b border-border-soft pb-5 mb-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-sage">Active Promotions</p>
        <h1 className="mt-1 font-serif text-4xl font-semibold text-ink-primary">Offers &amp; Coupons</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Currently active promotional codes verified by BookWise store rules.
        </p>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : loading ? (
        <LoadingState label="Loading active offers..." />
      ) : offers.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title="No active offers right now"
          description="Check back soon for curated seasonal promotions and coupon codes."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {offers.map((offer) => (
            <div
              key={offer.id}
              className="rounded-editorial border border-border-soft bg-surface-white p-6 shadow-card flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-lg font-bold text-brand-forest">{offer.code}</span>
                  <Badge tone="success">
                    {offer.discount_type === 'percentage'
                      ? `${offer.discount_value}% Off`
                      : `${formatINR(offer.discount_value)} Off`}
                  </Badge>
                </div>
                {offer.description && (
                  <p className="mt-2 text-sm text-ink-secondary">{offer.description}</p>
                )}
                <div className="mt-4 space-y-1 text-xs text-ink-muted">
                  <p>Minimum order: {formatINR(offer.min_order_value || 0)}</p>
                  {offer.max_discount_amount && <p>Max discount: {formatINR(offer.max_discount_amount)}</p>}
                  <p>{offer.applies_to_all ? 'Applies to entire catalogue' : 'Applies to selected books / categories'}</p>
                  {offer.expires_at && <p>Valid until: {formatDateIST(offer.expires_at)}</p>}
                </div>
              </div>

              <Button variant="secondary" onClick={() => copyCode(offer.code)}>
                <Copy className="h-4 w-4" /> Copy Code
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
