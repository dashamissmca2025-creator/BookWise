import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Compass,
  HeartHandshake,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import logoImg from '@/assets/bookwise-logo.png';
import { useStoreConfig } from '@/context/StoreConfigContext';
import { useToast } from '@/context/ToastContext';
import { getCategoryFallbackImage, resolveCategoryImageUrl } from '@/lib/categoryImages';
import { fetchHomepageData, subscribeNewsletter } from '@/services/storefrontService';
import { getStoragePublicUrl } from '@/lib/supabaseClient';
import { STORAGE_BUCKETS } from '@/utils/constants';
import { BookCard } from '@/components/storefront/BookCard';
import { Button } from '@/components/Button';
import { ErrorState, LoadingState } from '@/components/StateViews';

export function HomePage() {
  const { shipping } = useStoreConfig();
  const toast = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  const [subscribedMsg, setSubscribedMsg] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await fetchHomepageData());
    } catch (err) {
      setError(err.message || 'Unable to load storefront.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubscribe = async (e) => {
    e.preventDefault();
    setSubscribedMsg('');
    setSubscribing(true);
    try {
      await subscribeNewsletter({ email, consent });
      setSubscribedMsg('Thank you for subscribing to BookWise reading notes and catalogue updates.');
      setEmail('');
      setConsent(false);
      toast.success('Subscribed', 'You are subscribed to the BookWise newsletter.');
    } catch (err) {
      toast.error('Subscription failed', err.message);
    } finally {
      setSubscribing(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1320px] px-4 py-12 sm:px-8 lg:px-12">
        <LoadingState label="Preparing the BookWise bookstore..." />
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

  const heroBanner = data?.banners?.find((b) => b.placement === 'hero') || null;
  const heroImgUrl = heroBanner?.image_path
    ? getStoragePublicUrl(STORAGE_BUCKETS.BANNERS, heroBanner.image_path)
    : null;
  const newsletterBanner = data?.banners?.find((b) => b.placement === 'newsletter') || null;
  const newsletterBgUrl = newsletterBanner?.image_path
    ? getStoragePublicUrl(STORAGE_BUCKETS.BANNERS, newsletterBanner.image_path)
    : null;

  const campaignBanners = (data?.banners || []).filter((b) => b.placement === 'campaign');
  const displayCategories = (data?.categories || []).slice(0, 6);

  // Use genuine bestseller books if flagged, else featured, else latest published catalogue
  const primaryShowcaseBooks =
    data?.bestsellerBooks?.length > 0
      ? { title: 'Bestselling Books', eyebrow: 'Reader Favorites', items: data.bestsellerBooks }
      : data?.featuredBooks?.length > 0
        ? { title: 'Featured Selections', eyebrow: 'Curated Picks', items: data.featuredBooks }
        : { title: 'Explore Our Catalogue', eyebrow: 'Published Books', items: data?.latestBooks || [] };

  const secondaryBooks =
    data?.newArrivalBooks?.length > 0
      ? { title: 'New Arrivals', eyebrow: 'Fresh on the Shelves', items: data.newArrivalBooks }
      : null;

  return (
    <div>
      {/* 1. Split Editorial Hero */}
      <section className="border-b border-border-soft bg-surface-ivory">
        <div className="mx-auto grid max-w-[1320px] grid-cols-1 items-center gap-8 px-4 py-10 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:px-12 lg:py-14">
          <div className="lg:col-span-5 space-y-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-sage">
              {heroBanner?.eyebrow || 'Curated Indian Online Bookstore'}
            </p>
            <h1 className="font-serif text-4xl font-semibold leading-[1.08] text-ink-primary sm:text-5xl">
              {heroBanner?.title || 'Stories Worth Keeping on Every Shelf.'}
            </h1>
            <p className="text-base leading-relaxed text-ink-secondary max-w-lg">
              {heroBanner?.subtitle ||
                'Discover thoughtfully organized fiction, non-fiction, academic titles, and timeless classics delivered across India.'}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to={heroBanner?.cta_url || '/books'}>
                <Button size="lg">
                  {heroBanner?.cta_text || 'Browse Books'}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
              <Link to="/categories">
                <Button variant="secondary" size="lg">
                  Explore Categories
                </Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-editorial border border-border-soft bg-surface-warm aspect-[16/10] flex items-center justify-center">
              {heroImgUrl ? (
                <img
                  src={heroImgUrl}
                  alt={heroBanner?.title || 'BookWise curated collection'}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center justify-center p-8 text-center">
                  <img src={logoImg} alt="BookWise — Read, Shop, Explore" className="h-36 sm:h-44 w-auto object-contain" />
                  <p className="mt-4 font-serif text-xl text-brand-forest">
                    Curated Books • Delivered Pan-India
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Service-Benefit Strip */}
      <section className="border-b border-border-soft bg-surface-white">
        <div className="mx-auto grid max-w-[1320px] grid-cols-2 gap-4 px-4 py-6 sm:px-8 lg:grid-cols-4 lg:divide-x lg:divide-border-soft lg:px-12">
          <div className="flex items-start gap-3 lg:pr-4">
            <Truck className="h-5 w-5 shrink-0 text-brand-forest mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold text-ink-primary">Pan-India Delivery</p>
              <p className="text-xs text-ink-secondary mt-0.5">
                {shipping.default_estimated_delivery_text || 'Serving readers across India'}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3 lg:px-4">
            <BookOpen className="h-5 w-5 shrink-0 text-brand-forest mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold text-ink-primary">Genuine Editions</p>
              <p className="text-xs text-ink-secondary mt-0.5">Verified ISBN &amp; publisher editions</p>
            </div>
          </div>
          <div className="flex items-start gap-3 lg:px-4">
            <ShieldCheck className="h-5 w-5 shrink-0 text-brand-forest mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold text-ink-primary">Transparent Pricing</p>
              <p className="text-xs text-ink-secondary mt-0.5">
                {shipping.cod_enabled ? 'Cash on Delivery available' : 'Clear INR pricing & order tracking'}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3 lg:pl-4">
            <HeartHandshake className="h-5 w-5 shrink-0 text-brand-forest mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold text-ink-primary">Reader Support</p>
              <p className="text-xs text-ink-secondary mt-0.5">Direct assistance on every order</p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Browse by Category (6-Column Image-Led Cards) */}
      <section className="mx-auto max-w-[1320px] px-4 py-12 sm:px-8 lg:px-12">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-sage">
              Browse by Category
            </p>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-ink-primary">
              Find Your Next Chapter
            </h2>
          </div>
          <Link to="/categories" className="text-xs font-semibold uppercase tracking-wider text-brand-forest hover:underline">
            View All Categories →
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {displayCategories.map((cat) => {
            const storageUrl = cat.image_path
              ? getStoragePublicUrl(STORAGE_BUCKETS.CATEGORY_IMAGES, cat.image_path)
              : null;
            const fallbackUrl = getCategoryFallbackImage(cat);
            const imgUrl = resolveCategoryImageUrl(cat, storageUrl);
            return (
              <Link
                key={cat.id}
                to={`/category/${cat.slug}`}
                className="group relative flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-editorial bg-brand-forest p-4 text-surface-ivory"
              >
                {imgUrl && (
                  <img
                    src={imgUrl}
                    alt={cat.name}
                    loading="lazy"
                    onError={(e) => {
                      if (e.currentTarget.src !== fallbackUrl && !e.currentTarget.dataset.fallbackApplied) {
                        e.currentTarget.dataset.fallbackApplied = '1';
                        e.currentTarget.src = fallbackUrl;
                      }
                    }}
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                )}
                <div
                  className="absolute inset-0 bg-gradient-to-t from-brand-forest-deep/90 via-brand-forest-deep/45 to-brand-forest/20"
                  aria-hidden="true"
                />
                <div className="relative z-10">
                  <BookOpen className="mb-2 h-5 w-5 text-accent-gold" aria-hidden="true" />
                  <h3 className="font-sans text-sm font-semibold leading-snug text-surface-white">{cat.name}</h3>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 4. Primary Featured / Bestseller Grid */}
      <section className="mx-auto max-w-[1320px] px-4 pb-12 sm:px-8 lg:px-12">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-sage">
              {primaryShowcaseBooks.eyebrow}
            </p>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-ink-primary">
              {primaryShowcaseBooks.title}
            </h2>
          </div>
          <Link to="/books" className="text-xs font-semibold uppercase tracking-wider text-brand-forest hover:underline">
            View All Books →
          </Link>
        </div>

        {primaryShowcaseBooks.items.length === 0 ? (
          <div className="rounded-editorial border border-dashed border-border-soft bg-surface-white p-10 text-center">
            <p className="font-serif text-xl text-ink-primary">No published books available yet</p>
            <p className="mt-1 text-sm text-ink-secondary">
              Published titles added in the BookWise Admin Panel will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {primaryShowcaseBooks.items.map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </div>
        )}
      </section>

      {/* Optional New Arrivals or Dynamic Admin-Curated Sections */}
      {secondaryBooks && (
        <section className="border-y border-border-soft bg-surface-warm/50 py-12">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-8 lg:px-12">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-sage">
                  {secondaryBooks.eyebrow}
                </p>
                <h2 className="mt-1 font-serif text-3xl font-semibold text-ink-primary">
                  {secondaryBooks.title}
                </h2>
              </div>
              <Link to="/books?sort=newest" className="text-xs font-semibold uppercase tracking-wider text-brand-forest hover:underline">
                View Newest →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {secondaryBooks.items.map((book) => (
                <BookCard key={book.id} book={book} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Dynamic Admin-Configured Homepage Sections */}
      {(data?.sections || []).map((sec) =>
        sec.books?.length > 0 ? (
          <section key={sec.id} className="mx-auto max-w-[1320px] px-4 py-10 sm:px-8 lg:px-12">
            <div className="mb-6">
              {sec.eyebrow && (
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-sage">{sec.eyebrow}</p>
              )}
              <h2 className="mt-1 font-serif text-3xl font-semibold text-ink-primary">{sec.title}</h2>
              {sec.subtitle && <p className="mt-1 text-sm text-ink-secondary">{sec.subtitle}</p>}
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {sec.books.slice(0, sec.max_items || 6).map((book) => (
                <BookCard key={book.id} book={book} />
              ))}
            </div>
          </section>
        ) : null
      )}

      {/* Campaign Banners if configured */}
      {campaignBanners.length > 0 && (
        <section className="mx-auto max-w-[1320px] px-4 pb-10 sm:px-8 lg:px-12 space-y-6">
          {campaignBanners.map((cb) => (
            <div key={cb.id} className="rounded-editorial border border-border-soft bg-surface-warm p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
              <div>
                {cb.eyebrow && <p className="text-[11px] font-semibold uppercase tracking-widest text-brand-sage">{cb.eyebrow}</p>}
                <h3 className="font-serif text-2xl font-semibold text-ink-primary mt-1">{cb.title}</h3>
                {cb.subtitle && <p className="text-sm text-ink-secondary mt-1">{cb.subtitle}</p>}
              </div>
              {cb.cta_text && (
                <Link to={cb.cta_url || '/offers'}>
                  <Button>{cb.cta_text}</Button>
                </Link>
              )}
            </div>
          ))}
        </section>
      )}

      {/* 5. Newsletter Banner */}
      <section className="mx-auto max-w-[1320px] px-4 py-6 sm:px-8 lg:px-12">
        <div className="relative overflow-hidden rounded-editorial bg-brand-forest text-surface-ivory p-8 sm:p-12">
          {newsletterBgUrl && (
            <img
              src={newsletterBgUrl}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover opacity-30"
            />
          )}
          <div className="relative z-10 max-w-xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent-gold">
              The BookWise Letter
            </p>
            <h2 className="mt-2 font-serif text-3xl font-semibold text-surface-white sm:text-4xl">
              {newsletterBanner?.title || 'Curated Reading Notes & New Arrivals'}
            </h2>
            <p className="mt-2 text-sm text-surface-sand/90">
              {newsletterBanner?.subtitle ||
                'Receive thoughtful book recommendations, new Indian & world editions, and seasonal store updates.'}
            </p>

            <form onSubmit={handleSubscribe} className="mt-5 space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row">
                <label htmlFor="newsletter-email" className="sr-only">
                  Email address
                </label>
                <input
                  id="newsletter-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="h-11 flex-1 rounded-editorial border border-surface-sand/40 bg-surface-white px-3.5 text-sm text-ink-primary placeholder:text-ink-muted"
                />
                <Button
                  type="submit"
                  loading={subscribing}
                  className="bg-accent-gold text-brand-forest-deep border-accent-gold hover:bg-brand-olive hover:text-surface-white"
                >
                  Subscribe
                </Button>
              </div>
              <label className="flex items-start gap-2 text-xs text-surface-sand/90 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-accent-gold"
                />
                <span>
                  I agree to receive email updates from BookWise in accordance with the{' '}
                  <Link to="/privacy-policy" className="underline text-surface-white">
                    Privacy Policy
                  </Link>
                  .
                </span>
              </label>
              {subscribedMsg && (
                <p role="status" className="text-xs font-medium text-accent-gold">
                  {subscribedMsg}
                </p>
              )}
            </form>
          </div>
        </div>
      </section>

      {/* 6. Secondary Trust Row */}
      <section className="mx-auto max-w-[1320px] px-4 pt-10 sm:px-8 lg:px-12">
        <div className="grid grid-cols-2 gap-4 border-t border-border-soft pt-8 lg:grid-cols-4">
          <div className="flex items-center gap-2.5 text-xs text-ink-secondary">
            <Sparkles className="h-4 w-4 shrink-0 text-brand-forest" aria-hidden="true" />
            <span>Thoughtfully curated book catalogue</span>
          </div>
          <div className="flex items-center gap-2.5 text-xs text-ink-secondary">
            <Compass className="h-4 w-4 shrink-0 text-brand-forest" aria-hidden="true" />
            <span>Clear edition &amp; format selection</span>
          </div>
          <div className="flex items-center gap-2.5 text-xs text-ink-secondary">
            <ShieldCheck className="h-4 w-4 shrink-0 text-brand-forest" aria-hidden="true" />
            <span>Direct store order integrity</span>
          </div>
          <div className="flex items-center gap-2.5 text-xs text-ink-secondary">
            <BookOpen className="h-4 w-4 shrink-0 text-brand-forest" aria-hidden="true" />
            <span>Built for Indian readers</span>
          </div>
        </div>
      </section>
    </div>
  );
}
