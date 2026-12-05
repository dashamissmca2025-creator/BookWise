import { Link } from 'react-router-dom';
import { ArrowRight, Heart, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { getStoragePublicUrl } from '@/lib/supabaseClient';
import { formatINR } from '@/lib/formatters';
import { STORAGE_BUCKETS } from '@/utils/constants';
import { Button } from '@/components/Button';
import { EmptyState, LoadingState } from '@/components/StateViews';

export function CartPage() {
  const { items, loading, subtotal, updateQuantity, removeItem } = useCart();
  const { toggleWishlist, isSaved } = useWishlist();

  if (loading) {
    return (
      <div className="mx-auto max-w-[1320px] px-4 py-12 sm:px-8 lg:px-12">
        <LoadingState label="Loading your shopping bag..." />
      </div>
    );
  }

  const hasUnavailable = items.some((i) => !i.isAvailable || i.exceedsStock);

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-8 lg:px-12">
      <div className="border-b border-border-soft pb-5 mb-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-sage">Your Selection</p>
        <h1 className="mt-1 font-serif text-4xl font-semibold text-ink-primary">Shopping Cart</h1>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="Your shopping cart is empty"
          description="Discover curated titles across fiction, non-fiction, academic, and classics."
          action={
            <Link to="/books">
              <Button>Continue Shopping</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8 space-y-4">
            {items.map((item) => {
              const imgUrl = item.primaryImage
                ? getStoragePublicUrl(
                    item.primaryImage.bucket_name || STORAGE_BUCKETS.BOOK_COVERS,
                    item.primaryImage.storage_path
                  )
                : null;
              return (
                <div
                  key={item.variantId}
                  className="flex flex-col sm:flex-row gap-4 rounded-editorial border border-border-soft bg-surface-white p-4"
                >
                  <Link
                    to={`/book/${item.slug}`}
                    className="h-32 w-22 shrink-0 overflow-hidden rounded border border-border-soft bg-surface-warm"
                  >
                    {imgUrl && <img src={imgUrl} alt={item.title} className="h-full w-full object-cover" />}
                  </Link>

                  <div className="flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <Link to={`/book/${item.slug}`} className="font-serif text-xl font-semibold text-ink-primary hover:underline">
                            {item.title}
                          </Link>
                          {item.authorNames && <p className="text-xs text-ink-secondary">{item.authorNames}</p>}
                          <p className="text-xs text-ink-muted mt-0.5 capitalize">
                            Edition: {item.variantLabel}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-base font-semibold text-ink-primary">{formatINR(item.lineTotal)}</p>
                          <p className="text-xs text-ink-muted">{formatINR(item.unitPrice)} each</p>
                        </div>
                      </div>

                      {!item.isAvailable && (
                        <p className="mt-2 text-xs font-medium text-status-error">
                          This edition is currently out of stock or unavailable. Remove it to proceed to checkout.
                        </p>
                      )}
                      {item.isAvailable && item.exceedsStock && (
                        <p className="mt-2 text-xs font-medium text-status-error">
                          Only {item.availableStock} unit(s) currently available. Please reduce quantity.
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border-soft/60">
                      <div className="inline-flex items-center rounded-editorial border border-border-soft">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.variantId, item.quantity - 1, item.availableStock)}
                          aria-label={`Decrease quantity for ${item.title}`}
                          className="p-2 hover:bg-surface-warm"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-3 text-xs font-semibold">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.variantId, item.quantity + 1, item.availableStock)}
                          aria-label={`Increase quantity for ${item.title}`}
                          className="p-2 hover:bg-surface-warm"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => toggleWishlist(item.bookId)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-ink-secondary hover:text-brand-forest"
                        >
                          <Heart className={`h-3.5 w-3.5 ${isSaved(item.bookId) ? 'fill-status-error text-status-error' : ''}`} />
                          {isSaved(item.bookId) ? 'Saved' : 'Save to Wishlist'}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItem(item.variantId)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-status-error hover:underline"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <aside className="lg:col-span-4 rounded-editorial border border-border-soft bg-surface-white p-6 h-fit space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-ink-primary">Order Summary</h2>
            <div className="space-y-2 text-sm border-b border-border-soft pb-4">
              <div className="flex justify-between text-ink-secondary">
                <span>Subtotal</span>
                <span className="font-semibold text-ink-primary">{formatINR(subtotal)}</span>
              </div>
              <div className="flex justify-between text-xs text-ink-muted">
                <span>Coupons, Shipping &amp; GST</span>
                <span>Calculated at checkout</span>
              </div>
            </div>

            {hasUnavailable && (
              <p className="text-xs font-medium text-status-error">
                Resolve unavailable or over-stock items before checking out.
              </p>
            )}

            <Link to="/checkout" className={hasUnavailable ? 'pointer-events-none opacity-50 block' : 'block'}>
              <Button size="lg" className="w-full" disabled={hasUnavailable}>
                Proceed to Checkout <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>

            <Link to="/books" className="block text-center text-xs font-semibold text-brand-forest hover:underline">
              Continue Shopping
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
