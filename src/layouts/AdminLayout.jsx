import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  PlusCircle,
  Users,
  Building2,
  FolderTree,
  Boxes,
  ArrowLeftRight,
  AlertTriangle,
  Truck,
  ShoppingBag,
  UserCheck,
  Ticket,
  ReceiptIndianRupee,
  CreditCard,
  Wallet,
  Image as ImageIcon,
  MapPin,
  ShieldCheck,
  BarChart3,
  Bell,
  History,
  Settings,
  Menu,
  X,
  LogOut,
  ChevronRight,
} from 'lucide-react';
import logoImg from '@/assets/bookwise-logo.png';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabaseClient';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard.view', exact: true },
    ],
  },
  {
    label: 'Catalogue',
    items: [
      { to: '/admin/books', label: 'All Books', icon: BookOpen, permission: 'catalogue.view', exact: true },
      { to: '/admin/books/new', label: 'Add New Book', icon: PlusCircle, permission: 'catalogue.manage' },
      { to: '/admin/authors', label: 'Authors', icon: Users, permission: 'catalogue.view' },
      { to: '/admin/publishers', label: 'Publishers', icon: Building2, permission: 'catalogue.view' },
      { to: '/admin/categories', label: 'Categories & Subcategories', icon: FolderTree, permission: 'catalogue.view' },
    ],
  },
  {
    label: 'Inventory & Procurement',
    items: [
      { to: '/admin/inventory', label: 'Stock Overview', icon: Boxes, permission: 'inventory.view', exact: true },
      { to: '/admin/inventory/movements', label: 'Stock Movements', icon: ArrowLeftRight, permission: 'inventory.view' },
      { to: '/admin/inventory/low-stock', label: 'Low Stock Alerts', icon: AlertTriangle, permission: 'inventory.view' },
      { to: '/admin/suppliers', label: 'Suppliers (Deferred)', icon: Truck, permission: 'catalogue.view' },
    ],
  },
  {
    label: 'Commerce & Tax',
    items: [
      { to: '/admin/orders', label: 'Orders', icon: ShoppingBag, permission: 'orders.view' },
      { to: '/admin/payments', label: 'Payments & Refunds', icon: CreditCard, permission: 'payments.view' },
      { to: '/admin/customers', label: 'Customers', icon: UserCheck, permission: 'customers.view' },
      { to: '/admin/coupons', label: 'Coupons & Promotions', icon: Ticket, permission: 'coupons.manage' },
      { to: '/admin/tax-settings', label: 'GST & Tax Config', icon: ReceiptIndianRupee, permission: 'tax.manage' },
      { to: '/admin/shipping-settings', label: 'Shipping Settings', icon: MapPin, permission: 'shipping.manage' },
      { to: '/admin/payment-settings', label: 'Payment & Email Setup', icon: Wallet, permission: 'settings.manage' },
    ],
  },
  {
    label: 'Storefront & Operations',
    items: [
      { to: '/admin/banners', label: 'Banners & Homepage', icon: ImageIcon, permission: 'content.manage' },
      { to: '/admin/staff-access', label: 'Staff & Access', icon: ShieldCheck, permission: 'staff.manage' },
      { to: '/admin/reports', label: 'Reports & Analytics', icon: BarChart3, permission: 'reports.view' },
      { to: '/admin/notifications', label: 'Notifications', icon: Bell, permission: null },
      { to: '/admin/activity-logs', label: 'Activity Logs', icon: History, permission: 'logs.view' },
      { to: '/admin/website-settings', label: 'Website Settings', icon: Settings, permission: 'settings.manage' },
    ],
  },
];

const ROUTE_TITLES = {
  '/admin': 'Dashboard',
  '/admin/books': 'All Books',
  '/admin/books/new': 'Add New Book',
  '/admin/authors': 'Authors',
  '/admin/publishers': 'Publishers',
  '/admin/categories': 'Book Categories & Subcategories',
  '/admin/inventory': 'Stock Overview',
  '/admin/inventory/movements': 'Stock Movements',
  '/admin/inventory/low-stock': 'Low Stock & Out of Stock',
  '/admin/suppliers': 'Suppliers (Deferred)',
  '/admin/orders': 'Orders',
  '/admin/payments': 'Payments, Refunds & Reconciliation',
  '/admin/customers': 'Customers',
  '/admin/coupons': 'Coupons & Promotions',
  '/admin/tax-settings': 'GST & Tax Configuration',
  '/admin/banners': 'Banners & Homepage Content',
  '/admin/shipping-settings': 'Shipping Settings',
  '/admin/payment-settings': 'Payment Gateway & Email Settings',
  '/admin/staff-access': 'Staff & Access Management',
  '/admin/reports': 'Reports & Analytics',
  '/admin/notifications': 'Notifications',
  '/admin/activity-logs': 'Activity Logs',
  '/admin/website-settings': 'Website Settings',
};

export function AdminLayout() {
  const { profile, role, hasPermission, signOut } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const location = useLocation();

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('is_read', false)
      .then(({ count }) => {
        if (active && typeof count === 'number') setUnreadCount(count);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [location.pathname]);

  const currentTitle =
    ROUTE_TITLES[location.pathname] ||
    (location.pathname.startsWith('/admin/books/') ? 'Book Details' : null) ||
    (location.pathname.startsWith('/admin/orders/') ? 'Order Details' : null) ||
    (location.pathname.startsWith('/admin/customers/') ? 'Customer Profile' : null) ||
    'Administration';

  const renderNav = () => (
    <nav aria-label="Admin sidebar navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
      {NAV_GROUPS.map((group) => {
        const visibleItems = group.items.filter((item) => !item.permission || hasPermission(item.permission));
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
                      {item.to === '/admin/notifications' && unreadCount > 0 && (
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
          <Link to="/admin" className="flex items-center gap-2.5 min-w-0">
            <img src={logoImg} alt="BookWise" className="h-10 w-auto object-contain" />
            <div className="min-w-0">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-sage">
                Admin Portal
              </span>
            </div>
          </Link>
        </div>
        {renderNav()}
        <div className="border-t border-brand-forest-deep p-3 text-xs text-surface-sand/80">
          <p className="font-medium text-surface-ivory truncate">{profile?.full_name || profile?.email}</p>
          <p className="text-[11px] text-surface-sand/75">{role?.name || 'Staff'}</p>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-brand-forest-deep/50"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-brand-forest text-surface-ivory shadow-drawer">
            <div className="flex items-center justify-between border-b border-brand-forest-deep px-4 py-3 bg-surface-white">
              <img src={logoImg} alt="BookWise" className="h-9 w-auto object-contain" />
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-editorial p-2 text-ink-primary hover:bg-surface-warm"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNav()}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-border-soft bg-surface-white/95 backdrop-blur-sm">
          <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden rounded-editorial border border-border-soft p-2 text-ink-primary hover:bg-surface-warm min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1 text-[11px] text-ink-muted">
                  <Link to="/admin" className="hover:text-brand-forest">
                    BookWise Admin
                  </Link>
                  <ChevronRight className="h-3 w-3" aria-hidden="true" />
                  <span className="text-ink-secondary font-medium truncate">{currentTitle}</span>
                </nav>
                <h1 className="font-serif text-xl sm:text-2xl font-semibold text-ink-primary truncate">
                  {currentTitle}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <Link
                to="/"
                className="hidden sm:inline-flex items-center rounded-editorial border border-border-soft bg-surface-ivory px-2.5 py-1.5 text-xs font-medium text-brand-forest hover:bg-surface-warm"
              >
                Storefront
              </Link>
              <Link
                to="/admin/notifications"
                aria-label="Notifications"
                className="relative rounded-editorial border border-border-soft p-2 text-ink-secondary hover:bg-surface-warm hover:text-ink-primary min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-status-error px-1 text-[10px] font-bold text-surface-white">
                    {unreadCount}
                  </span>
                )}
              </Link>

              <div className="hidden md:block text-right">
                <p className="text-xs font-semibold text-ink-primary leading-tight">
                  {profile?.full_name || profile?.email}
                </p>
                <p className="text-[11px] text-ink-muted">{role?.name}</p>
              </div>

              <button
                type="button"
                onClick={signOut}
                className="inline-flex items-center gap-1.5 rounded-editorial border border-border-soft bg-surface-ivory px-3 py-2 text-xs font-medium text-ink-primary hover:bg-surface-warm min-h-[40px]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1400px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
