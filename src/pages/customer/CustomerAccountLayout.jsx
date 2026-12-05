import { NavLink, Outlet } from 'react-router-dom';
import { Heart, LogOut, MapPin, Package, Star, User, LayoutGrid } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

const ACCOUNT_LINKS = [
  { to: '/account', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/account/profile', label: 'Profile', icon: User },
  { to: '/account/addresses', label: 'Addresses', icon: MapPin },
  { to: '/account/orders', label: 'My Orders', icon: Package },
  { to: '/wishlist', label: 'Wishlist', icon: Heart },
  { to: '/account/reviews', label: 'My Reviews', icon: Star },
];

export function CustomerAccountLayout() {
  const { profile, isAuthorizedStaff, signOut } = useAuth();

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-8 lg:px-12">
      <div className="border-b border-border-soft pb-5 mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-sage">Reader Account</p>
          <h1 className="mt-1 font-serif text-4xl font-semibold text-ink-primary">
            {profile?.full_name ? `Welcome, ${profile.full_name}` : 'My Account'}
          </h1>
          <p className="text-xs text-ink-muted mt-1">{profile?.email}</p>
        </div>
        {isAuthorizedStaff && (
          <NavLink
            to="/admin"
            className="inline-flex items-center rounded-editorial bg-brand-forest px-4 py-2 text-xs font-semibold text-surface-ivory hover:bg-brand-forest-deep"
          >
            Go to Admin Panel →
          </NavLink>
        )}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <nav aria-label="Customer account navigation" className="rounded-editorial border border-border-soft bg-surface-white p-3 space-y-1">
            {ACCOUNT_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-editorial px-3 py-2.5 text-sm font-medium transition-colors ${
                      isActive ? 'bg-brand-forest text-surface-ivory' : 'text-ink-primary hover:bg-surface-warm'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
            <button
              type="button"
              onClick={signOut}
              className="w-full flex items-center gap-2.5 rounded-editorial px-3 py-2.5 text-sm font-medium text-status-error hover:bg-status-error/5"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </nav>
        </aside>

        <div className="lg:col-span-9">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
