import { Link } from 'react-router-dom';
import { Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useWishlist } from '@/context/WishlistContext';
import { useCart } from '@/context/CartContext';
import { getStoragePublicUrl } from '@/lib/supabaseClient';
import { formatINR } from '@/lib/formatters';
import { STORAGE_BUCKETS } from '@/utils/constants';
import { getEffectivePriceInfo, getVariantAvailableStock } from '@/services/storefrontService';
import { Button } from '@/components/Button';
import { EmptyState, LoadingState } from '@/components/StateViews';

export function WishlistPage() {
  const { isAuthenticated } = useAuth();
  const { items, loading, toggleWishlist } = useWishlist();
  const { addItem } = useCart();

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-8 lg:px-12">
      <div className="border-b border-border-soft pb-5 mb-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-sage">Saved Reading List</p>
        <h1 className="mt-1 font-serif text-4xl font-semibold text-ink-primary">My Wishlist</h1>
      </div>

      {!isAuthenticated ? (
        <EmptyState
          icon={Heart}
          title="Sign in to view your wishlist"
          description="Save books you love and access them anytime across your devices."
          action={
            <Link to="/login">
              <Button>Sign In</Button>
            </Link>
          }
        />
      ) : loading ? (
        <LoadingState label="Loading your wishlist..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="Your wishlist is empty"
          description="Tap the heart icon on any book to save it for later."
          action={
            <Link to="/books">
              <Button variant="secondary">Browse Books</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((w) => {
            const book = w.book;
            const variants = (book.book_variants || []).filter((v) => v.is_active !== false);
            const defVar = variants.find((v) => v.is_default) || variants[0] || null;
            const stock = defVar ? getVariantAvailableStock(defVar) : 0;
            const pricing = getEffectivePriceInfo(defVar || book);
            const imgs = [...(book.book_images || [])].sort((a, b) => a.sort_order - b.sort_order);
            const primary = imgs.find((i) => i.is_primary) || imgs[0] || null;
            const coverUrl = primary
              ? getStoragePublicUrl(primary.bucket_name || STORAGE_BUCKETS.BOOK_COVERS, primary.storage_path)
              : null;

            return (
              <div key={w.id} className="rounded-editorial border border-border-soft bg-surface-white p-4 flex flex-col justify-between gap-4">
                <div>
                  <Link to={`/book/${book.slug}`} className="block aspect-[2/3] overflow-hidden rounded bg-surface-warm">
                    {coverUrl && <img src={coverUrl} alt={book.title} className="h-full w-full object-cover" />}
                  </Link>
                  <Link to={`/book/${book.slug}`} className="mt-3 block font-semibold text-sm text-ink-primary hover:underline line-clamp-2">
                    {book.title}
                  </Link>
                  <p className="mt-1 text-sm font-semibold text-ink-primary">{formatINR(pricing.effectivePrice)}</p>
                  <p className="text-xs text-ink-muted">{stock > 0 ? 'In Stock' : 'Out of Stock'}</p>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    className="flex-1"
                    disabled={!defVar || stock <= 0}
                    onClick={async () => {
                      const ok = await addItem({
                        bookId: book.id,
                        variantId: defVar.id,
                        quantity: 1,
                        availableStock: stock,
                      });
                      if (ok) await toggleWishlist(book.id);
                    }}
                  >
                    <ShoppingBag className="h-3.5 w-3.5" /> Move to Cart
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => toggleWishlist(book.id)} aria-label={`Remove ${book.title}`}>
                    <Trash2 className="h-3.5 w-3.5 text-status-error" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
