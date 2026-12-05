import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Heart,
  Minus,
  Plus,
  Share2,
  ShoppingBag,
  Star,
  Truck,
  ZoomIn,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { useStoreConfig } from '@/context/StoreConfigContext';
import { useToast } from '@/context/ToastContext';
import {
  fetchBookDetailBySlug,
  getEffectivePriceInfo,
  getVariantAvailableStock,
  submitBookReview,
} from '@/services/storefrontService';
import { getStoragePublicUrl } from '@/lib/supabaseClient';
import { formatDateIST, formatINR } from '@/lib/formatters';
import { STORAGE_BUCKETS } from '@/utils/constants';
import { BookCard } from '@/components/storefront/BookCard';
import { Button } from '@/components/Button';
import { Badge } from '@/components/Badge';
import { FormField, Input, Textarea } from '@/components/FormControls';
import { Modal } from '@/components/Modal';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';

export function BookDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const { addItem } = useCart();
  const { isSaved, toggleWishlist } = useWishlist();
  const { shipping, gst } = useStoreConfig();
  const toast = useToast();

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [zoomOpen, setZoomOpen] = useState(false);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchBookDetailBySlug(slug);
      setDetail(res);
      if (res?.book) {
        const defVar = res.book.defaultVariant || res.book.activeVariants[0];
        setSelectedVariantId(defVar?.id || '');
        setSelectedImageIdx(0);
        setQuantity(1);
        const myReview = (res.reviews || []).find((r) => r.customer_id === user?.id);
        if (myReview) {
          setReviewRating(myReview.rating);
          setReviewTitle(myReview.title || '');
          setReviewComment(myReview.comment || '');
        }
      }
    } catch (err) {
      setError(err.message || 'Unable to load book details.');
    } finally {
      setLoading(false);
    }
  }, [slug, user?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const book = detail?.book;
  const activeVariants = useMemo(() => book?.activeVariants || [], [book?.activeVariants]);
  const selectedVariant = useMemo(
    () => activeVariants.find((v) => v.id === selectedVariantId) || activeVariants[0] || null,
    [activeVariants, selectedVariantId]
  );

  // Switch image if selected variant has an associated image
  useEffect(() => {
    if (!book?.images?.length || !selectedVariant?.id) return;
    const varImgIdx = book.images.findIndex((img) => img.variant_id === selectedVariant.id);
    if (varImgIdx >= 0) setSelectedImageIdx(varImgIdx);
  }, [book?.images, selectedVariant?.id]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1320px] px-4 py-12 sm:px-8 lg:px-12">
        <LoadingState label="Loading book details..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-[1320px] px-4 py-12 sm:px-8 lg:px-12">
        <ErrorState message={error} onRetry={load} />
      </div>
    );
  }

  if (!book) {
    return (
      <div className="mx-auto max-w-[1320px] px-4 py-12 sm:px-8 lg:px-12">
        <EmptyState
          title="Book unavailable or not found"
          description="This title may have been unpublished or the link may be outdated."
          action={
            <Link to="/books">
              <Button variant="secondary">Browse All Books</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const images = book.images || [];
  const activeImage = images[selectedImageIdx] || images[0] || null;
  const activeImgUrl = activeImage
    ? getStoragePublicUrl(activeImage.bucket_name || STORAGE_BUCKETS.BOOK_COVERS, activeImage.storage_path)
    : null;

  const pricing = getEffectivePriceInfo(selectedVariant || book);
  const availableStock = selectedVariant ? getVariantAvailableStock(selectedVariant) : 0;
  const inStock = Boolean(selectedVariant && availableStock > 0);
  const saved = isSaved(book.id);

  const displayedIsbn = selectedVariant?.isbn_13 || selectedVariant?.isbn_10 || book.isbn_13 || book.isbn_10;
  const displayedEdition = selectedVariant?.edition || book.edition;
  const displayedLanguage = selectedVariant?.language || book.language;
  const displayedFormat = selectedVariant?.format || book.format;

  const handleAddToCart = async (goToCheckout = false) => {
    if (!selectedVariant || !inStock) return;
    const ok = await addItem({
      bookId: book.id,
      variantId: selectedVariant.id,
      quantity,
      availableStock,
      openDrawer: !goToCheckout,
    });
    if (ok && goToCheckout) {
      navigate('/checkout');
    }
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: book.title, url: shareUrl });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success('Link copied', 'Book link copied to clipboard.');
    } catch {
      toast.info('Share link', shareUrl);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setSubmittingReview(true);
    try {
      await submitBookReview({
        bookId: book.id,
        rating: reviewRating,
        title: reviewTitle,
        comment: reviewComment,
      });
      toast.success('Review saved', 'Thank you for sharing your review.');
      load();
    } catch (err) {
      toast.error('Unable to submit review', err.message);
    } finally {
      setSubmittingReview(false);
    }
  };

  const specs = [
    ['ISBN', displayedIsbn],
    ['Format', displayedFormat?.replaceAll('_', ' ')],
    ['Edition', displayedEdition],
    ['Language', displayedLanguage],
    ['Publisher', book.publisher?.name],
    ['Imprint', book.imprint || book.publisher?.imprint_name],
    ['Pages', book.page_count ? `${book.page_count} pages` : null],
    ['Publication Date', book.publication_date ? formatDateIST(book.publication_date) : book.publication_year],
    ['SKU', selectedVariant?.sku || book.sku],
  ].filter(([, val]) => Boolean(val));

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-8 sm:px-8 lg:px-12 space-y-14">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
        <Link to="/" className="hover:text-brand-forest">Home</Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        {book.category && (
          <>
            <Link to={`/category/${book.category.slug}`} className="hover:text-brand-forest">
              {book.category.name}
            </Link>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </>
        )}
        {book.subcategory && (
          <>
            <Link to={`/category/${book.subcategory.slug}`} className="hover:text-brand-forest">
              {book.subcategory.name}
            </Link>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </>
        )}
        <span className="text-ink-primary font-medium truncate">{book.title}</span>
      </nav>

      {/* Main PDP Split */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Gallery */}
        <div className="lg:col-span-5 space-y-3">
          <div className="relative aspect-[2/3] w-full max-w-md mx-auto overflow-hidden rounded-editorial border border-border-soft bg-surface-warm flex items-center justify-center">
            {activeImgUrl ? (
              <>
                <img
                  src={activeImgUrl}
                  alt={activeImage?.alt_text || book.title}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  aria-label="Zoom book cover"
                  className="absolute bottom-3 right-3 rounded-full border border-border-soft bg-surface-white/95 p-2 text-ink-primary hover:bg-surface-warm"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
              </>
            ) : (
              <div className="p-8 text-center text-ink-muted">
                <BookOpen className="mx-auto h-12 w-12 mb-2 opacity-60" />
                <p className="font-serif text-lg">{book.title}</p>
              </div>
            )}
          </div>

          {images.length > 1 && (
            <div className="flex flex-wrap justify-center gap-2.5">
              {images.map((img, idx) => {
                const thumbUrl = getStoragePublicUrl(
                  img.bucket_name || STORAGE_BUCKETS.BOOK_COVERS,
                  img.storage_path
                );
                return (
                  <button
                    key={img.id || idx}
                    type="button"
                    onClick={() => setSelectedImageIdx(idx)}
                    aria-label={`View image ${idx + 1}`}
                    className={`h-20 w-14 overflow-hidden rounded border-2 transition-colors ${
                      idx === selectedImageIdx ? 'border-brand-forest' : 'border-border-soft opacity-75 hover:opacity-100'
                    }`}
                  >
                    {thumbUrl && <img src={thumbUrl} alt="" className="h-full w-full object-cover" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Product Purchase Info */}
        <div className="lg:col-span-7 space-y-6">
          <div>
            {book.category && (
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-sage">
                {book.category.name}
              </p>
            )}
            <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-ink-primary">{book.title}</h1>
            {book.subtitle && <p className="mt-1 text-base text-ink-secondary">{book.subtitle}</p>}

            {book.authors?.length > 0 && (
              <p className="mt-2 text-sm text-ink-secondary">
                By{' '}
                {book.authors.map((a, idx) => (
                  <span key={a.id}>
                    {idx > 0 && ', '}
                    <Link to={`/author/${a.slug}`} className="font-medium text-brand-forest hover:underline">
                      {a.name}
                    </Link>
                  </span>
                ))}
              </p>
            )}

            {book.ratingCount > 0 && (
              <a href="#reviews" className="mt-2 inline-flex items-center gap-1.5 text-xs text-ink-secondary hover:underline">
                <Star className="h-4 w-4 fill-accent-gold text-accent-gold" aria-hidden="true" />
                <span className="font-semibold text-ink-primary">{book.ratingAverage}</span>
                <span>({book.ratingCount} review{book.ratingCount === 1 ? '' : 's'})</span>
              </a>
            )}
          </div>

          {/* Pricing Block */}
          <div className="rounded-editorial border border-border-soft bg-surface-white p-5 space-y-2">
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="text-3xl font-semibold text-ink-primary">{formatINR(pricing.effectivePrice)}</span>
              {pricing.hasDiscount && (
                <>
                  <span className="text-base text-ink-muted line-through">{formatINR(pricing.mrp)}</span>
                  <Badge tone="success">Save {pricing.discountPct}%</Badge>
                </>
              )}
            </div>
            <p className="text-xs text-ink-muted">
              {gst.is_gst_registered
                ? gst.pricing_tax_mode === 'inclusive'
                  ? 'Inclusive of applicable taxes'
                  : 'Applicable GST calculated at checkout'
                : 'Prices in INR (₹)'}
            </p>
            <div className="pt-1">
              {inStock ? (
                <Badge tone="success">
                  <CheckCircle2 className="h-3.5 w-3.5" /> In Stock ({availableStock} available)
                </Badge>
              ) : (
                <Badge tone="danger">Out of Stock</Badge>
              )}
            </div>
          </div>

          {/* Edition / Format Variant Selector */}
          {activeVariants.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-2">
                Select Edition / Format
              </p>
              <div className="flex flex-wrap gap-2.5">
                {activeVariants.map((v) => {
                  const vPrice = getEffectivePriceInfo(v);
                  const vStock = getVariantAvailableStock(v);
                  const isSelected = v.id === selectedVariant?.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(v.id);
                        setQuantity(1);
                      }}
                      className={`rounded-editorial border px-4 py-2.5 text-left transition-colors ${
                        isSelected
                          ? 'border-brand-forest bg-brand-forest/5 ring-1 ring-brand-forest'
                          : 'border-border-soft bg-surface-white hover:bg-surface-warm'
                      }`}
                    >
                      <p className="text-xs font-semibold text-ink-primary capitalize">
                        {v.variant_title || v.format.replaceAll('_', ' ')}
                      </p>
                      <p className="text-xs text-ink-secondary mt-0.5">
                        {formatINR(vPrice.effectivePrice)} • {vStock > 0 ? 'In Stock' : 'Out of Stock'}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity & Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center rounded-editorial border border-border-soft bg-surface-white h-12">
              <button
                type="button"
                disabled={!inStock || quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="px-3.5 h-full text-ink-secondary hover:bg-surface-warm disabled:opacity-40"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="px-4 text-sm font-semibold">{quantity}</span>
              <button
                type="button"
                disabled={!inStock || quantity >= availableStock}
                onClick={() => setQuantity((q) => Math.min(availableStock, q + 1))}
                aria-label="Increase quantity"
                className="px-3.5 h-full text-ink-secondary hover:bg-surface-warm disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <Button size="lg" disabled={!inStock} onClick={() => handleAddToCart(false)} className="flex-1 min-w-[160px]">
              <ShoppingBag className="h-4 w-4" />
              {inStock ? 'Add to Cart' : 'Out of Stock'}
            </Button>

            <Button size="lg" variant="outline" disabled={!inStock} onClick={() => handleAddToCart(true)}>
              Buy Now
            </Button>

            <Button
              size="lg"
              variant="secondary"
              onClick={() => toggleWishlist(book.id)}
              aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
            >
              <Heart className={`h-4 w-4 ${saved ? 'fill-status-error text-status-error' : ''}`} />
            </Button>

            <Button size="lg" variant="secondary" onClick={handleShare} aria-label="Share this book">
              <Share2 className="h-4 w-4" />
            </Button>
          </div>

          {/* Delivery Info */}
          <div className="rounded-editorial border border-border-soft bg-surface-warm/50 p-4 text-xs text-ink-secondary space-y-1.5">
            <p className="flex items-center gap-2 font-semibold text-ink-primary">
              <Truck className="h-4 w-4 text-brand-forest" aria-hidden="true" />
              Pan-India Delivery Information
            </p>
            {shipping.default_estimated_delivery_text && <p>{shipping.default_estimated_delivery_text}</p>}
            {shipping.free_shipping_enabled && shipping.free_shipping_threshold && (
              <p>Complimentary shipping on eligible orders of ₹{shipping.free_shipping_threshold} or more.</p>
            )}
            <p>
              <Link to="/shipping-policy" className="text-brand-forest underline">Shipping Policy</Link>
              {' • '}
              <Link to="/return-policy" className="text-brand-forest underline">Return &amp; Refund Policy</Link>
            </p>
          </div>

          {/* Description & Specs */}
          {book.description && (
            <div className="space-y-2">
              <h2 className="font-serif text-2xl font-semibold text-ink-primary">About This Book</h2>
              <p className="text-sm leading-relaxed text-ink-secondary whitespace-pre-line">{book.description}</p>
            </div>
          )}

          {specs.length > 0 && (
            <div>
              <h2 className="font-serif text-2xl font-semibold text-ink-primary mb-3">Specifications</h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 rounded-editorial border border-border-soft bg-surface-white p-4 text-xs">
                {specs.map(([label, val]) => (
                  <div key={label} className="flex justify-between gap-3 border-b border-border-soft/60 pb-1.5">
                    <dt className="text-ink-muted font-medium">{label}</dt>
                    <dd className="text-ink-primary font-medium text-right capitalize">{val}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>

      {/* Ratings & Reviews */}
      <section id="reviews" className="border-t border-border-soft pt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-4 space-y-4">
          <h2 className="font-serif text-3xl font-semibold text-ink-primary">Reader Reviews</h2>
          {book.ratingCount > 0 ? (
            <div className="rounded-editorial border border-border-soft bg-surface-white p-5 space-y-3">
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-semibold text-ink-primary">{book.ratingAverage}</span>
                <span className="text-xs text-ink-muted">out of 5 ({book.ratingCount} reviews)</span>
              </div>
              <div className="space-y-1.5">
                {[5, 4, 3, 2, 1].map((stars) => {
                  const cnt = detail.distribution?.[stars] || 0;
                  const pct = book.ratingCount ? Math.round((cnt / book.ratingCount) * 100) : 0;
                  return (
                    <div key={stars} className="flex items-center gap-2 text-xs">
                      <span className="w-8 text-ink-secondary">{stars}★</span>
                      <div className="flex-1 h-2 rounded-full bg-surface-warm overflow-hidden">
                        <div className="h-full bg-accent-gold" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-8 text-right text-ink-muted">{cnt}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="text-sm text-ink-secondary">No customer reviews yet. Be the first to review this book.</p>
          )}

          {/* Review Submission Form */}
          <div className="rounded-editorial border border-border-soft bg-surface-white p-5">
            <h3 className="font-serif text-xl font-semibold text-ink-primary">Write a Review</h3>
            {!isAuthenticated ? (
              <p className="mt-2 text-xs text-ink-secondary">
                Please{' '}
                <Link to="/login" className="font-semibold text-brand-forest underline">
                  sign in
                </Link>{' '}
                to submit a rating and review.
              </p>
            ) : (
              <form onSubmit={handleReviewSubmit} className="mt-3 space-y-3">
                <div>
                  <span className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1">
                    Rating
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setReviewRating(n)}
                        aria-label={`Rate ${n} star${n > 1 ? 's' : ''}`}
                        className="p-1"
                      >
                        <Star
                          className={`h-5 w-5 ${
                            n <= reviewRating ? 'fill-accent-gold text-accent-gold' : 'text-border-soft'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <FormField label="Review Title" htmlFor="rev-title">
                  <Input
                    id="rev-title"
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    placeholder="Summarize your thoughts"
                  />
                </FormField>
                <FormField label="Review" htmlFor="rev-comment">
                  <Textarea
                    id="rev-comment"
                    rows={3}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="What did you think of this book?"
                  />
                </FormField>
                <Button type="submit" loading={submittingReview} className="w-full">
                  Submit Review
                </Button>
              </form>
            )}
          </div>
        </div>

        <div className="lg:col-span-8 space-y-4">
          {(detail.reviews || []).length === 0 ? (
            <EmptyState title="No reviews published yet" description="Reviews submitted by readers will appear here." />
          ) : (
            (detail.reviews || []).map((rev) => (
              <article key={rev.id} className="rounded-editorial border border-border-soft bg-surface-white p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-ink-primary">{rev.reviewer_name_snapshot}</span>
                    {rev.is_verified_purchase && <Badge tone="success">Verified Purchase</Badge>}
                  </div>
                  <span className="text-xs text-ink-muted">{formatDateIST(rev.created_at)}</span>
                </div>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`h-3.5 w-3.5 ${
                        n <= rev.rating ? 'fill-accent-gold text-accent-gold' : 'text-border-soft'
                      }`}
                    />
                  ))}
                </div>
                {rev.title && <h4 className="font-semibold text-sm text-ink-primary">{rev.title}</h4>}
                {rev.comment && <p className="text-sm text-ink-secondary leading-relaxed">{rev.comment}</p>}
              </article>
            ))
          )}
        </div>
      </section>

      {/* Related Books */}
      {detail.relatedBooks?.length > 0 && (
        <section className="border-t border-border-soft pt-10">
          <h2 className="font-serif text-3xl font-semibold text-ink-primary mb-6">Related Books</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {detail.relatedBooks.map((rb) => (
              <BookCard key={rb.id} book={rb} />
            ))}
          </div>
        </section>
      )}

      {/* Zoom Modal */}
      <Modal open={zoomOpen} onClose={() => setZoomOpen(false)} title={book.title} maxWidth="max-w-xl">
        {activeImgUrl && <img src={activeImgUrl} alt={book.title} className="w-full h-auto rounded" />}
      </Modal>
    </div>
  );
}
