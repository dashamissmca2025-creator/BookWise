import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { getStoragePublicUrl } from '@/lib/supabaseClient';
import { formatINR } from '@/lib/formatters';
import { STORAGE_BUCKETS } from '@/utils/constants';
import { Button } from '@/components/Button';

export function CartDrawer() {
  const { items, totalCount, subtotal, drawerOpen, setDrawerOpen, updateQuantity, removeItem } = useCart();

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, setDrawerOpen]);

  if (!drawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping cart">
      <div
        className="fixed inset-0 bg-brand-forest-deep/45"
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-surface-white shadow-drawer">
        <div className="flex items-center justify-between border-b border-border-soft px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-brand-forest" aria-hidden="true" />
            <h2 className="font-serif text-2xl font-semibold text-ink-primary">
              Your Bag ({totalCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close shopping bag"
            className="rounded-editorial p-2 text-ink-muted hover:bg-surface-warm hover:text-ink-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {items.length === 0 ? (
            <div className="py-16 text-center">
              <ShoppingBag className="mx-auto h-10 w-10 text-ink-muted opacity-50" aria-hidden="true" />
              <p className="mt-3 font-serif text-xl font-semibold text-ink-primary">Your bag is empty</p>
              <p className="mt-1 text-sm text-ink-secondary">Explore our curated bookstore to add titles.</p>
              <Link to="/books" onClick={() => setDrawerOpen(false)} className="inline-block mt-4">
                <Button variant="secondary">Browse Books</Button>
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-border-soft">
              {items.map((item) => {
                const imgUrl = item.primaryImage
                  ? getStoragePublicUrl(
                      item.primaryImage.bucket_name || STORAGE_BUCKETS.BOOK_COVERS,
                      item.primaryImage.storage_path
                    )
                  : null;
                return (
                  <li key={item.variantId} className="flex gap-3.5 py-4">
                    <Link
                      to={`/book/${item.slug}`}
                      onClick={() => setDrawerOpen(false)}
                      className="h-24 w-16 shrink-0 overflow-hidden rounded border border-border-soft bg-surface-warm"
                    >
                      {imgUrl && <img src={imgUrl} alt={item.title} className="h-full w-full object-cover" />}
                    </Link>
                    <div className="flex flex-1 flex-col min-w-0">
                      <Link
                        to={`/book/${item.slug}`}
                        onClick={() => setDrawerOpen(false)}
                        className="text-sm font-semibold text-ink-primary hover:underline line-clamp-2"
                      >
                        {item.title}
                      </Link>
                      <p className="text-xs text-ink-muted mt-0.5">{item.variantLabel}</p>
                      <p className="text-xs font-semibold text-ink-primary mt-1">{formatINR(item.unitPrice)}</p>

                      {!item.isAvailable && (
                        <p className="text-[11px] font-medium text-status-error mt-1">Currently unavailable</p>
                      )}

                      <div className="mt-auto pt-2 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-editorial border border-border-soft">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.variantId, item.quantity - 1, item.availableStock)}
                            aria-label={`Decrease quantity of ${item.title}`}
                            className="p-1.5 text-ink-secondary hover:bg-surface-warm"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-medium">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.variantId, item.quantity + 1, item.availableStock)}
                            aria-label={`Increase quantity of ${item.title}`}
                            className="p-1.5 text-ink-secondary hover:bg-surface-warm"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeItem(item.variantId)}
                          aria-label={`Remove ${item.title}`}
                          className="p-1.5 text-ink-muted hover:text-status-error"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-border-soft bg-surface-ivory/70 p-5 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-ink-secondary">Estimated Subtotal</span>
              <span className="text-base font-semibold text-ink-primary">{formatINR(subtotal)}</span>
            </div>
            <p className="text-[11px] text-ink-muted">
              Taxes, coupons, and shipping are calculated authoritatively at checkout.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <Link to="/cart" onClick={() => setDrawerOpen(false)}>
                <Button variant="secondary" className="w-full">
                  View Cart
                </Button>
              </Link>
              <Link to="/checkout" onClick={() => setDrawerOpen(false)}>
                <Button className="w-full">Checkout</Button>
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
