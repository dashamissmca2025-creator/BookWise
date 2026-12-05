import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Heart,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import logoImg from '@/assets/bookwise-logo.png';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { useStoreConfig } from '@/context/StoreConfigContext';
import { getStoragePublicUrl } from '@/lib/supabaseClient';
import { STORAGE_BUCKETS } from '@/utils/constants';
import { CartDrawer } from '@/components/storefront/CartDrawer';

export function StorefrontLayout() {
  const { website, shipping, categories } = useStoreConfig();
  const { isAuthenticated, isAuthorizedStaff, profile, signOut } = useAuth();
  const { totalCount, setDrawerOpen } = useCart();
  const { count: wishlistCount } = useWishlist();

  const [announcementDismissed, setAnnouncementDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoriesOpen, setCategoriesOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setMobileMenuOpen(false);
    setCategoriesOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setCategoriesOpen(false);
        setSearchOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const parentCategories = useMemo(
    () => categories.filter((c) => !c.parent_id).slice(0, 9),
    [categories]
  );

  const logoUrl = website.logo_storage_path
    ? getStoragePublicUrl(STORAGE_BUCKETS.BRAND_ASSETS, website.logo_storage_path)
    : logoImg;

  const announcementMessage =
    website.announcement_active && website.announcement_text
      ? website.announcement_text
      : shipping.free_shipping_enabled && shipping.free_shipping_threshold
        ? `Pan-India Delivery • Complimentary shipping on orders over ₹${shipping.free_shipping_threshold}`
        : null;

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/books');
  };

  const socialEntries = Object.entries(website.social_links || {}).filter(
    ([, url]) => typeof url === 'string' && url.startsWith('http')
  );

  return (
    <div className="min-h-screen flex flex-col bg-surface-ivory text-ink-primary">
      {/* 1. Announcement Bar */}
      {announcementMessage && !announcementDismissed && (
        <div className="bg-brand-forest text-surface-ivory text-xs">
          <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-4 py-1.5 sm:px-8 lg:px-12">
            <span className="hidden sm:inline text-surface-sand/80">Pan-India Bookstore</span>
            <p className="mx-auto text-center font-medium tracking-wide">{announcementMessage}</p>
            <button
              type="button"
              onClick={() => setAnnouncementDismissed(true)}
              aria-label="Dismiss announcement"
              className="rounded p-0.5 text-surface-ivory/80 hover:text-surface-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 2. Main Header & Navigation */}
      <header className="sticky top-0 z-40 border-b border-border-soft bg-surface-ivory/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-8 lg:px-12">
          {/* Mobile menu button + Logo */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden flex h-11 w-11 items-center justify-center rounded-editorial text-ink-primary hover:bg-surface-warm"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link to="/" className="flex items-center gap-2 shrink-0" aria-label="BookWise Home">
              <img src={logoUrl || logoImg} alt={website.store_name || 'BookWise'} className="h-11 w-auto object-contain" />
            </Link>
          </div>

          {/* Desktop Nav */}
          <nav aria-label="Main storefront navigation" className="hidden lg:flex items-center gap-6">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `text-xs font-semibold uppercase tracking-wider transition-colors ${
                  isActive ? 'text-brand-forest underline underline-offset-4' : 'text-ink-secondary hover:text-brand-forest'
                }`
              }
            >
              Home
            </NavLink>
            <NavLink
              to="/books"
              className={({ isActive }) =>
                `text-xs font-semibold uppercase tracking-wider transition-colors ${
                  isActive ? 'text-brand-forest underline underline-offset-4' : 'text-ink-secondary hover:text-brand-forest'
                }`
              }
            >
              Books
            </NavLink>

            <div className="relative">
              <button
                type="button"
                aria-expanded={categoriesOpen}
                onClick={() => setCategoriesOpen((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-ink-secondary hover:text-brand-forest"
              >
                Categories <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              {categoriesOpen && (
                <div className="absolute left-0 top-full mt-3 w-72 rounded-editorial border border-border-soft bg-surface-white p-3 shadow-drawer">
                  <div className="flex items-center justify-between border-b border-border-soft pb-2 mb-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      Browse Categories
                    </span>
                    <Link to="/categories" className="text-xs font-semibold text-brand-forest hover:underline">
                      View All
                    </Link>
                  </div>
                  <ul className="space-y-1 max-h-80 overflow-y-auto">
                    {parentCategories.map((cat) => (
                      <li key={cat.id}>
                        <Link
                          to={`/category/${cat.slug}`}
                          className="block rounded px-2.5 py-1.5 text-sm text-ink-primary hover:bg-surface-warm"
                        >
                          {cat.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <NavLink
              to="/authors"
              className={({ isActive }) =>
                `text-xs font-semibold uppercase tracking-wider transition-colors ${
                  isActive ? 'text-brand-forest underline underline-offset-4' : 'text-ink-secondary hover:text-brand-forest'
                }`
              }
            >
              Authors
            </NavLink>
            <NavLink
              to="/publishers"
              className={({ isActive }) =>
                `text-xs font-semibold uppercase tracking-wider transition-colors ${
                  isActive ? 'text-brand-forest underline underline-offset-4' : 'text-ink-secondary hover:text-brand-forest'
                }`
              }
            >
              Publishers
            </NavLink>
            <NavLink
              to="/offers"
              className={({ isActive }) =>
                `text-xs font-semibold uppercase tracking-wider transition-colors ${
                  isActive ? 'text-brand-forest underline underline-offset-4' : 'text-ink-secondary hover:text-brand-forest'
                }`
              }
            >
              Offers
            </NavLink>
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {isAuthorizedStaff && (
              <Link
                to="/admin"
                className="hidden md:inline-flex items-center rounded-editorial border border-brand-forest/30 bg-brand-forest/5 px-2.5 py-1.5 text-xs font-semibold text-brand-forest hover:bg-brand-forest hover:text-surface-ivory transition-colors"
              >
                Admin Panel
              </Link>
            )}
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search books"
              aria-expanded={searchOpen}
              className="flex h-11 w-11 items-center justify-center rounded-editorial text-ink-primary hover:bg-surface-warm"
            >
              <Search className="h-5 w-5" />
            </button>

            <Link
              to="/wishlist"
              aria-label={`Wishlist (${wishlistCount} saved)`}
              className="relative flex h-11 w-11 items-center justify-center rounded-editorial text-ink-primary hover:bg-surface-warm"
            >
              <Heart className="h-5 w-5" />
              {wishlistCount > 0 && (
                <span className="absolute top-1.5 right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-forest px-1 text-[10px] font-bold text-surface-ivory">
                  {wishlistCount}
                </span>
              )}
            </Link>

            <Link
              to={isAuthenticated ? '/account' : '/login'}
              aria-label={isAuthenticated ? 'My Account' : 'Sign In'}
              className="flex h-11 items-center gap-1.5 rounded-editorial px-2.5 text-ink-primary hover:bg-surface-warm"
            >
              <User className="h-5 w-5" />
              <span className="hidden md:inline text-xs font-medium max-w-[100px] truncate">
                {isAuthenticated ? profile?.full_name?.split(' ')[0] || 'Account' : 'Sign In'}
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={`Shopping bag (${totalCount} items)`}
              className="relative flex h-11 w-11 items-center justify-center rounded-editorial text-ink-primary hover:bg-surface-warm"
            >
              <ShoppingBag className="h-5 w-5" />
              {totalCount > 0 && (
                <span className="absolute top-1.5 right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-forest px-1 text-[10px] font-bold text-surface-ivory">
                  {totalCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Expandable Search Panel */}
        {searchOpen && (
          <div className="border-t border-border-soft bg-surface-white px-4 py-3 sm:px-8">
            <form onSubmit={handleSearchSubmit} className="mx-auto flex max-w-2xl items-center gap-2">
              <label htmlFor="header-search-input" className="sr-only">
                Search books by title, author, publisher, or ISBN
              </label>
              <input
                id="header-search-input"
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search books by title, author, ISBN, or publisher..."
                className="h-11 flex-1 rounded-editorial border border-border-soft bg-surface-ivory px-3.5 text-sm text-ink-primary focus:border-brand-forest focus:outline-none"
              />
              <button
                type="submit"
                className="h-11 rounded-editorial bg-brand-forest px-5 text-sm font-medium text-surface-ivory hover:bg-brand-forest-deep"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="h-11 w-11 flex items-center justify-center rounded-editorial text-ink-muted hover:bg-surface-warm"
              >
                <X className="h-5 w-5" />
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Mobile menu">
          <div className="fixed inset-0 bg-brand-forest-deep/45" onClick={() => setMobileMenuOpen(false)} />
          <nav className="relative z-10 flex w-80 max-w-[85vw] flex-col bg-surface-white p-5 shadow-drawer overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border-soft pb-3">
              <img src={logoUrl || logoImg} alt="BookWise" className="h-10 w-auto object-contain" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close mobile menu"
                className="p-2 rounded text-ink-muted hover:bg-surface-warm"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-1">
              {[
                ['/', 'Home'],
                ['/books', 'All Books'],
                ['/categories', 'Categories'],
                ['/authors', 'Authors'],
                ['/publishers', 'Publishers'],
                ['/offers', 'Offers'],
                ['/wishlist', 'Wishlist'],
                ['/cart', 'Shopping Cart'],
                [isAuthenticated ? '/account' : '/login', isAuthenticated ? 'My Account' : 'Sign In / Register'],
              ].map(([to, label]) => (
                <Link
                  key={to}
                  to={to}
                  className="block rounded-editorial px-3 py-2.5 text-sm font-medium text-ink-primary hover:bg-surface-warm"
                >
                  {label}
                </Link>
              ))}
              {isAuthorizedStaff && (
                <Link
                  to="/admin"
                  className="block rounded-editorial px-3 py-2.5 text-sm font-semibold text-brand-forest hover:bg-surface-warm"
                >
                  Admin Portal
                </Link>
              )}
              {isAuthenticated && (
                <button
                  type="button"
                  onClick={signOut}
                  className="w-full text-left rounded-editorial px-3 py-2.5 text-sm font-medium text-status-error hover:bg-status-error/5"
                >
                  Sign Out
                </button>
              )}
            </div>
          </nav>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Deep Forest-Green Multi-Column Footer */}
      <footer className="bg-brand-forest text-surface-ivory mt-16">
        <div className="mx-auto max-w-[1320px] px-4 py-12 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-3">
              <div className="inline-block rounded-editorial bg-surface-white px-3 py-1.5">
                <img src={logoUrl || logoImg} alt={website.store_name || 'BookWise'} className="h-10 w-auto object-contain" />
              </div>
              <p className="text-xs leading-relaxed text-surface-sand/85">
                {website.footer_about ||
                  'BookWise is a curated online bookstore delivering books across India.'}
              </p>
              {socialEntries.length > 0 && (
                <div className="flex flex-wrap gap-3 pt-1">
                  {socialEntries.map(([network, url]) => (
                    <a
                      key={network}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs capitalize text-surface-ivory/80 hover:text-accent-gold underline"
                    >
                      {network}
                    </a>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-accent-gold">
                Explore Books
              </h3>
              <ul className="mt-3 space-y-2 text-xs text-surface-ivory/85">
                <li><Link to="/books" className="hover:underline">All Books</Link></li>
                <li><Link to="/categories" className="hover:underline">Categories</Link></li>
                <li><Link to="/authors" className="hover:underline">Authors</Link></li>
                <li><Link to="/publishers" className="hover:underline">Publishers</Link></li>
                <li><Link to="/offers" className="hover:underline">Offers &amp; Coupons</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-accent-gold">
                Customer Care
              </h3>
              <ul className="mt-3 space-y-2 text-xs text-surface-ivory/85">
                <li><Link to="/account" className="hover:underline">My Account</Link></li>
                <li><Link to="/account/orders" className="hover:underline">Track Orders</Link></li>
                <li><Link to="/wishlist" className="hover:underline">Wishlist</Link></li>
                <li><Link to="/about" className="hover:underline">About BookWise</Link></li>
                <li><Link to="/contact" className="hover:underline">Contact Support</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-accent-gold">
                Policies &amp; Store
              </h3>
              <ul className="mt-3 space-y-2 text-xs text-surface-ivory/85">
                <li><Link to="/shipping-policy" className="hover:underline">Shipping Policy</Link></li>
                <li><Link to="/return-policy" className="hover:underline">Returns &amp; Refunds</Link></li>
                <li><Link to="/privacy-policy" className="hover:underline">Privacy Policy</Link></li>
                <li><Link to="/terms-and-conditions" className="hover:underline">Terms &amp; Conditions</Link></li>
                {isAuthorizedStaff && (
                  <li><Link to="/admin" className="text-accent-gold hover:underline">Admin Portal →</Link></li>
                )}
              </ul>
              {(website.support_email || website.support_phone) && (
                <div className="mt-4 pt-3 border-t border-brand-forest-deep text-[11px] text-surface-sand/80 space-y-0.5">
                  {website.support_email && <p>{website.support_email}</p>}
                  {website.support_phone && <p>{website.support_phone}</p>}
                </div>
              )}
            </div>
          </div>

          <div className="mt-10 border-t border-brand-forest-deep pt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-surface-sand/75">
            <p>© {new Date().getFullYear()} {website.store_name || 'BookWise'}. All rights reserved.</p>
            <p>India (INR ₹) • {website.tagline || 'READ • SHOP • EXPLORE'}</p>
          </div>
        </div>
      </footer>

      <CartDrawer />
    </div>
  );
}
