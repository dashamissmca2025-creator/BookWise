import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardList,
  Bell,
  ShoppingBag,
  Truck,
  Boxes,
  SlidersHorizontal,
  BookOpen,
  UserCheck,
  LifeBuoy,
  BarChart3,
  History,
  User,
  Menu,
  X,
  LogOut,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';
import logoImg from '@/assets/bookwise-logo.png';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabaseClient';

const STAFF_NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { to: '/staff/dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard.view' },
      { to: '/staff/tasks', label: 'Assigned Tasks', icon: ClipboardList, permission: 'tasks.view' },
      { to: '/staff/notifications', label: 'Notifications', icon: Bell, permission: 'notifications.view' },
      { to: '/staff/profile', label: 'My Profile', icon: User, permission: null },
    ],
  },
  {
    label: 'Order Fulfilment',
    items: [
      { to: '/staff/orders', label: 'Orders', icon: ShoppingBag, permission: 'orders.view' },
      { to: '/staff/shipments', label: 'Shipments & Dispatch', icon: Truck, permission: 'shipments.view' },
      { to: '/staff/customers', label: 'Customer Lookup', icon: UserCheck, permission: 'customers.view' },
      { to: '/staff/support', label: 'Customer Support', icon: LifeBuoy, permission: 'support.view' },
    ],
  },
  {
    label: 'Inventory & Catalogue',
    items: [
      { to: '/staff/inventory', label: 'Inventory Overview', icon: Boxes, permission: 'inventory.view', exact: true },
      {
        to: '/staff/inventory/stock-adjustments',
        label: 'Stock Adjustments',
        icon: SlidersHorizontal,
        permission: 'inventory.adjust',
      },
      { to: '/staff/products', label: 'Book Catalogue', icon: BookOpen, permission: 'catalogue.view' },
    ],
  },
  {
    label: 'Operations & Audit',
    items: [
      { to: '/staff/reports', label: 'Operational Reports', icon: BarChart3, permission: 'reports.view' },
      {
        to: '/staff/activity',
        label: 'Activity & History',
        icon: History,
        anyPermission: ['logs.view', 'activity.view_own'],
      },
    ],
  },
];

const ROUTE_TITLES = {
  '/staff': 'Staff Dashboard',
  '/staff/dashboard': 'Staff Dashboard',
  '/staff/profile': 'My Staff Profile',
  '/staff/tasks': 'Assigned Tasks',
  '/staff/notifications': 'Notifications',
  '/staff/orders': 'Order Fulfilment',
  '/staff/shipments': 'Shipments & Dispatch',
  '/staff/inventory': 'Inventory Overview',
  '/staff/inventory/stock-adjustments': 'Stock Adjustments & Movements',
  '/staff/products': 'Book Catalogue',
  '/staff/customers': 'Customer Support Lookup',
  '/staff/support': 'Support Tickets',
  '/staff/reports': 'Operational Reports',
  '/staff/activity': 'Work History & Activity',
};

export function StaffLayout() {
  const { user, profile, role, hasPermission, isAdmin, signOut } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!supabase || !user?.id || !hasPermission('notifications.view')) {
      setUnreadCount(0);
      return;
    }
    let active = true;
    Promise.all([
      supabase.from('notifications').select('id, recipient_user_id, is_read'),
      supabase.from('notification_reads').select('notification_id').eq('user_id', user.id),
    ])
      .then(([nRes, rRes]) => {
        if (!active || nRes.error) return;
        const reads = new Set((!rRes.error && rRes.data ? rRes.data : []).map((r) => r.notification_id));
        const count = (nRes.data || []).filter(
          (n) => !reads.has(n.id) && !(n.recipient_user_id === user.id && n.is_read)
        ).length;
        setUnreadCount(count);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [hasPermission, location.pathname, user?.id]);

  const currentTitle = useMemo(() => {
    return (
      ROUTE_TITLES[location.pathname] ||
      (location.pathname.startsWith('/staff/orders/') ? 'Order Fulfilment Details' : null) ||
      (location.pathname.startsWith('/staff/products/') ? 'Product Details' : null) ||
      (location.pathname.startsWith('/staff/customers/') ? 'Customer Fulfilment View' : null) ||
      'Staff Operations'
    );
  }, [location.pathname]);

  const handleSignOut = async () => {
    await signOut();
    navigate('/staff/login', { replace: true });
  };

  const canSeeItem = (item) => {
    if (item.anyPermission) {
      return item.anyPermission.some((perm) => hasPermission(perm));
    }
    if (!item.permission) return true;
    return hasPermission(item.permission);
  };

  const renderNav = () => (
    <nav aria-label="Staff sidebar navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
      {STAFF_NAV_GROUPS.map((group) => {
        const visibleItems = group.items.filter(canSeeItem);
        if (visibleItems.length === 0) return null;

        return (
          <div key={group.label}>
            <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-surface-sand/70">
              {group.label}
            </p>
            <ul className="mt-1.5 space-y-1">
              {visibleItems.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.exact}
                      className={({ isActive }) =>
                        `flex items-center justify-between gap-2.5 rounded-editorial px-3 py-2 text-sm transition-colors ${
                          isActive
                            ? 'bg-surface-ivory text-brand-forest font-semibold'
                            : 'text-surface-ivory/85 hover:bg-brand-forest-deep hover:text-surface-white'
                        }`
                      }
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.to === '/staff/notifications' && unreadCount > 0 && (
                        <span className="rounded-full bg-accent-gold px-2 py-0.5 text-[10px] font-bold text-brand-forest-deep">
                          {unreadCount}
                        </span>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-surface-ivory text-ink-primary">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-brand-forest text-surface-ivory border-r border-brand-forest-deep">
        <div className="flex items-center gap-3 border-b border-brand-forest-deep px-4 py-3.5 bg-surface-white">
          <Link to="/staff/dashboard" className="flex items-center gap-2.5 min-w-0">
            <img src={logoImg} alt="BookWise" className="h-10 w-auto object-contain" />
            <div className="min-w-0">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-sage">
                Staff Portal
              </span>
            </div>
          </Link>
        </div>
        {renderNav()}
        <div className="border-t border-brand-forest-deep px-4 py-3 text-xs text-surface-ivory/80 space-y-2">
          <div className="truncate">
            <p className="font-semibold text-surface-white truncate">{profile?.full_name || 'Staff Member'}</p>
            <p className="text-[11px] text-surface-sand/80 truncate">{role?.name || 'Staff'}</p>
          </div>
          {isAdmin && (
            <Link
              to="/admin"
              className="flex items-center gap-1.5 text-[11px] font-medium text-accent-gold hover:underline"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Switch to Admin Portal
            </Link>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink-primary/40"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 flex w-72 max-w-[85vw] flex-col bg-brand-forest text-surface-ivory shadow-drawer">
            <div className="flex items-center justify-between border-b border-brand-forest-deep bg-surface-white px-4 py-3">
              <img src={logoImg} alt="BookWise" className="h-9 w-auto object-contain" />
              <button
                type="button"
                aria-label="Close staff menu"
                onClick={() => setSidebarOpen(false)}
                className="rounded p-1.5 text-ink-secondary hover:bg-surface-warm"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNav()}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-border-soft bg-surface-white/95 backdrop-blur px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open staff menu"
              onClick={() => setSidebarOpen(true)}
              className="rounded-editorial p-2 text-ink-secondary hover:bg-surface-warm lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-ink-muted">
                <span>BookWise Staff</span>
                <ChevronRight className="h-3 w-3" aria-hidden="true" />
                <span className="truncate">{currentTitle}</span>
              </div>
              <h1 className="font-serif text-xl sm:text-2xl font-semibold text-ink-primary truncate">
                {currentTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {hasPermission('notifications.view') && (
              <Link
                to="/staff/notifications"
                aria-label="Staff notifications"
                className="relative rounded-editorial border border-border-soft p-2 text-ink-secondary hover:bg-surface-ivory"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-forest px-1 text-[10px] font-bold text-surface-white">
                    {unreadCount}
                  </span>
                )}
              </Link>
            )}

            <Link
              to="/staff/profile"
              className="hidden sm:flex items-center gap-2 rounded-editorial border border-border-soft bg-surface-ivory px-3 py-1.5 hover:bg-surface-warm"
            >
              <span className="text-xs font-medium text-ink-primary">{profile?.full_name || profile?.email}</span>
              <span className="rounded bg-brand-forest px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-surface-white">
                {role?.name || 'Staff'}
              </span>
            </Link>

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-editorial border border-border-soft px-3 py-1.5 text-xs font-medium text-ink-secondary hover:bg-surface-warm hover:text-ink-primary transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
