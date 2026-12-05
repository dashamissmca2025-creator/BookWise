import { Link } from 'react-router-dom';
import { BookOpen, Heart, ShoppingBag, Star } from 'lucide-react';
import { getStoragePublicUrl } from '@/lib/supabaseClient';
import { formatINR } from '@/lib/formatters';
import { STORAGE_BUCKETS } from '@/utils/constants';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { getVariantAvailableStock } from '@/services/storefrontService';

export function BookCard({ book }) {
  const { addItem } = useCart();
  const { isSaved, toggleWishlist } = useWishlist();

  const coverUrl = book.primaryImage
    ? getStoragePublicUrl(book.primaryImage.bucket_name || STORAGE_BUCKETS.BOOK_COVERS, book.primaryImage.storage_path)
    : null;

  const defaultVariant = book.defaultVariant;
  const availableStock = defaultVariant ? getVariantAvailableStock(defaultVariant) : book.totalAvailableStock;
  const isOutOfStock = book.totalAvailableStock <= 0;
  const saved = isSaved(book.id);

  // Show at most one meaningful genuine badge
  let statusBadge = null;
  if (isOutOfStock) {
    statusBadge = { label: 'Out of Stock', cls: 'bg-surface-white/95 text-status-error border-status-error/30' };
  } else if (book.is_bestseller) {
    statusBadge = { label: 'Bestseller', cls: 'bg-brand-forest text-surface-ivory border-brand-forest' };
  } else if (book.is_new_arrival) {
    statusBadge = { label: 'New Arrival', cls: 'bg-surface-white/95 text-brand-forest border-border-soft' };
  } else if (book.pricing?.hasDiscount) {
    statusBadge = { label: `${book.pricing.discountPct}% Off`, cls: 'bg-accent-gold/95 text-brand-forest-deep border-accent-gold' };
  }

  const handleQuickAdd = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!defaultVariant || availableStock <= 0) return;
    await addItem({
      bookId: book.id,
      variantId: defaultVariant.id,
      quantity: 1,
      availableStock,
    });
  };

  const handleWishlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    await toggleWishlist(book.id);
  };

  return (
    <article className="group flex flex-col">
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-editorial bg-surface-warm border border-border-soft">
        <Link to={`/book/${book.slug}`} className="block h-full w-full">
          {coverUrl ? (
            <img
              src={coverUrl}
              alt={book.primaryImage?.alt_text || book.title}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center text-ink-muted">
              <BookOpen className="h-8 w-8 mb-2 opacity-60" aria-hidden="true" />
              <span className="font-serif text-sm text-ink-secondary line-clamp-2">{book.title}</span>
            </div>
          )}
        </Link>

        {statusBadge && (
          <span
            className={`pointer-events-none absolute top-2.5 left-2.5 rounded border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${statusBadge.cls}`}
          >
            {statusBadge.label}
          </span>
        )}

        <button
          type="button"
          onClick={handleWishlist}
          aria-label={saved ? `Remove ${book.title} from wishlist` : `Save ${book.title} to wishlist`}
          className={`absolute top-2.5 right-2.5 flex h-9 w-9 items-center justify-center rounded-full border bg-surface-white/95 transition-colors ${
            saved ? 'border-status-error/40 text-status-error' : 'border-border-soft text-ink-secondary hover:text-brand-forest'
          }`}
        >
          <Heart className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 flex flex-1 flex-col">
        <Link to={`/book/${book.slug}`} className="group-hover:underline">
          <h3 className="text-[15px] font-semibold leading-snug text-ink-primary line-clamp-2">{book.title}</h3>
        </Link>

        {book.authorNames && (
          <p className="mt-0.5 text-xs text-ink-secondary truncate">{book.authorNames}</p>
        )}

        {book.ratingCount > 0 && (
          <div className="mt-1.5 flex items-center gap-1 text-xs text-ink-secondary">
            <Star className="h-3.5 w-3.5 fill-accent-gold text-accent-gold" aria-hidden="true" />
            <span className="font-medium text-ink-primary">{book.ratingAverage}</span>
            <span className="text-ink-muted">({book.ratingCount})</span>
          </div>
        )}

        <div className="mt-auto pt-2.5 flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-1.5">
            <span className="text-sm font-semibold text-ink-primary">
              {formatINR(book.pricing?.effectivePrice ?? book.selling_price)}
            </span>
            {book.pricing?.hasDiscount && (
              <span className="text-xs text-ink-muted line-through">{formatINR(book.pricing.mrp)}</span>
            )}
          </div>

          {defaultVariant && availableStock > 0 ? (
            <button
              type="button"
              onClick={handleQuickAdd}
              aria-label={`Add ${book.title} to cart`}
              className="inline-flex h-8 items-center gap-1 rounded-editorial border border-brand-forest/30 bg-surface-white px-2.5 text-xs font-medium text-brand-forest hover:bg-brand-forest hover:text-surface-ivory transition-colors"
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              Add
            </button>
          ) : (
            <span className="text-[11px] font-medium text-ink-muted">Unavailable</span>
          )}
        </div>
      </div>
    </article>
  );
}
