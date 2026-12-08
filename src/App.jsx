import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { isResetPasswordPath, parseRecoveryUrlState, resolveResetPasswordPath } from '@/lib/authRecovery';
import { ToastProvider } from '@/context/ToastContext';
import { StoreConfigProvider } from '@/context/StoreConfigContext';
import { CartProvider } from '@/context/CartContext';
import { WishlistProvider } from '@/context/WishlistContext';
import { CustomerProtectedRoute, ProtectedRoute, StaffProtectedRoute } from '@/components/ProtectedRoute';
import { AdminLayout } from '@/layouts/AdminLayout';
import { StaffLayout } from '@/layouts/StaffLayout';
import { StorefrontLayout } from '@/layouts/StorefrontLayout';

// Admin Auth & Pages
import { LoginPage } from '@/pages/auth/LoginPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { BooksListPage } from '@/pages/catalogue/BooksListPage';
import { BookFormPage } from '@/pages/catalogue/BookFormPage';
import { AuthorsPage } from '@/pages/catalogue/AuthorsPage';
import { PublishersPage } from '@/pages/catalogue/PublishersPage';
import { CategoriesPage } from '@/pages/catalogue/CategoriesPage';
import { InventoryOverviewPage } from '@/pages/inventory/InventoryOverviewPage';
import { StockMovementsPage } from '@/pages/inventory/StockMovementsPage';
import { SuppliersDeferredPage } from '@/pages/inventory/SuppliersDeferredPage';
import { OrdersPage } from '@/pages/commerce/OrdersPage';
import { OrderDetailPage } from '@/pages/commerce/OrderDetailPage';
import { PaymentsPage } from '@/pages/commerce/PaymentsPage';
import { CustomersPage } from '@/pages/commerce/CustomersPage';
import { CouponsPage } from '@/pages/commerce/CouponsPage';
import { TaxSettingsPage } from '@/pages/settings/TaxSettingsPage';
import { BannersContentPage } from '@/pages/settings/BannersContentPage';
import { PaymentSettingsPage } from '@/pages/settings/PaymentSettingsPage';
import { ShippingSettingsPage } from '@/pages/settings/ShippingSettingsPage';
import { WebsiteSettingsPage } from '@/pages/settings/WebsiteSettingsPage';
import { StaffAccessPage } from '@/pages/operations/StaffAccessPage';
import { ReportsPage } from '@/pages/operations/ReportsPage';
import { NotificationsPage } from '@/pages/operations/NotificationsPage';
import { ActivityLogsPage } from '@/pages/operations/ActivityLogsPage';

// Customer Storefront Pages
import { HomePage } from '@/pages/storefront/HomePage';
import { BooksCatalogPage } from '@/pages/storefront/BooksCatalogPage';
import { CategoriesIndexPage } from '@/pages/storefront/CategoriesIndexPage';
import { AuthorDetailPage, AuthorsDirectoryPage } from '@/pages/storefront/AuthorsStorefrontPages';
import { PublisherDetailPage, PublishersDirectoryPage } from '@/pages/storefront/PublishersStorefrontPages';
import { BookDetailPage } from '@/pages/storefront/BookDetailPage';
import { CartPage } from '@/pages/storefront/CartPage';
import { WishlistPage } from '@/pages/storefront/WishlistPage';
import { OffersPage } from '@/pages/storefront/OffersPage';
import { AboutPage, ContactPage, PolicyPage } from '@/pages/storefront/InfoPages';

// Customer Auth, Account, Checkout & Orders
import {
  CustomerForgotPasswordPage,
  CustomerLoginPage,
  CustomerRegisterPage,
  CustomerResetPasswordPage,
} from '@/pages/customer/CustomerAuthPages';
import { CustomerAccountLayout } from '@/pages/customer/CustomerAccountLayout';
import {
  AccountAddressesPage,
  AccountOverviewPage,
  AccountProfilePage,
  AccountReviewsPage,
} from '@/pages/customer/CustomerAccountPages';
import { AccountOrderDetailPage, AccountOrdersPage } from '@/pages/customer/CustomerOrdersPages';
import { CheckoutPage } from '@/pages/customer/CheckoutPage';

// Staff Auth & Operational Portal Pages
import {
  StaffForgotPasswordPage,
  StaffLoginPage,
  StaffResetPasswordPage,
} from '@/pages/staff/StaffAuthPages';
import { StaffDashboardPage } from '@/pages/staff/StaffDashboardPage';
import { StaffProfilePage } from '@/pages/staff/StaffProfilePage';
import { StaffOrderDetailPage, StaffOrdersPage } from '@/pages/staff/StaffOrdersPages';
import {
  StaffInventoryPage,
  StaffProductDetailPage,
  StaffProductsPage,
  StaffStockAdjustmentsPage,
} from '@/pages/staff/StaffInventoryPages';
import {
  StaffCustomerDetailPage,
  StaffCustomersPage,
  StaffShipmentsPage,
  StaffSupportPage,
} from '@/pages/staff/StaffFulfilmentPages';
import {
  StaffActivityPage,
  StaffNotificationsPage,
  StaffReportsPage,
  StaffTasksPage,
} from '@/pages/staff/StaffWorkspacePages';

function RecoveryRouteGuard() {
  const { loading, hasRecoverySession } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    if (isResetPasswordPath(location.pathname)) return;

    const urlState = parseRecoveryUrlState(location.search, location.hash);
    if (hasRecoverySession) {
      navigate(resolveResetPasswordPath(location.pathname), { replace: true });
      return;
    }

    if (urlState.urlError) {
      navigate(
        `${resolveResetPasswordPath(location.pathname)}${location.search || ''}${location.hash || ''}`,
        { replace: true }
      );
    }
  }, [hasRecoverySession, loading, location.hash, location.pathname, location.search, navigate]);

  return null;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <StoreConfigProvider>
          <CartProvider>
            <WishlistProvider>
              <BrowserRouter>
                <RecoveryRouteGuard />
                <Routes>
                  {/* Customer Storefront Routes */}
                  <Route element={<StorefrontLayout />}>
                    <Route index element={<HomePage />} />
                    <Route path="books" element={<BooksCatalogPage mode="all" />} />
                    <Route path="categories" element={<CategoriesIndexPage />} />
                    <Route path="category/:slug" element={<BooksCatalogPage mode="category" />} />
                    <Route path="search" element={<BooksCatalogPage mode="search" />} />
                    <Route path="book/:slug" element={<BookDetailPage />} />
                    <Route path="authors" element={<AuthorsDirectoryPage />} />
                    <Route path="author/:slug" element={<AuthorDetailPage />} />
                    <Route path="publishers" element={<PublishersDirectoryPage />} />
                    <Route path="publisher/:slug" element={<PublisherDetailPage />} />
                    <Route path="cart" element={<CartPage />} />
                    <Route path="wishlist" element={<WishlistPage />} />
                    <Route path="offers" element={<OffersPage />} />
                    <Route path="about" element={<AboutPage />} />
                    <Route path="contact" element={<ContactPage />} />
                    <Route path="privacy-policy" element={<PolicyPage type="privacy" />} />
                    <Route path="terms-and-conditions" element={<PolicyPage type="terms" />} />
                    <Route path="shipping-policy" element={<PolicyPage type="shipping" />} />
                    <Route path="return-policy" element={<PolicyPage type="returns" />} />

                    {/* Customer Auth */}
                    <Route path="login" element={<CustomerLoginPage />} />
                    <Route path="register" element={<CustomerRegisterPage />} />
                    <Route path="forgot-password" element={<CustomerForgotPasswordPage />} />
                    <Route path="reset-password" element={<CustomerResetPasswordPage />} />

                    {/* Protected Customer Account & Checkout */}
                    <Route
                      path="checkout"
                      element={
                        <CustomerProtectedRoute>
                          <CheckoutPage />
                        </CustomerProtectedRoute>
                      }
                    />
                    <Route
                      path="account"
                      element={
                        <CustomerProtectedRoute>
                          <CustomerAccountLayout />
                        </CustomerProtectedRoute>
                      }
                    >
                      <Route index element={<AccountOverviewPage />} />
                      <Route path="profile" element={<AccountProfilePage />} />
                      <Route path="addresses" element={<AccountAddressesPage />} />
                      <Route path="orders" element={<AccountOrdersPage />} />
                      <Route path="orders/:orderId" element={<AccountOrderDetailPage />} />
                      <Route path="reviews" element={<AccountReviewsPage />} />
                    </Route>
                  </Route>

                  {/* Admin Auth & Protected Admin Panel Routes */}
                  <Route path="/admin/login" element={<LoginPage />} />
                  <Route path="/admin/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/admin/reset-password" element={<ResetPasswordPage />} />

                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute>
                        <AdminLayout />
                      </ProtectedRoute>
                    }
                  >
                    <Route
                      index
                      element={
                        <ProtectedRoute permission="dashboard.view">
                          <DashboardPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="books"
                      element={
                        <ProtectedRoute permission="catalogue.view">
                          <BooksListPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="books/new"
                      element={
                        <ProtectedRoute permission="catalogue.manage">
                          <BookFormPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="books/:id/edit"
                      element={
                        <ProtectedRoute permission="catalogue.manage">
                          <BookFormPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="authors"
                      element={
                        <ProtectedRoute permission="catalogue.view">
                          <AuthorsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="publishers"
                      element={
                        <ProtectedRoute permission="catalogue.view">
                          <PublishersPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="categories"
                      element={
                        <ProtectedRoute permission="catalogue.view">
                          <CategoriesPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="inventory"
                      element={
                        <ProtectedRoute permission="inventory.view">
                          <InventoryOverviewPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="inventory/movements"
                      element={
                        <ProtectedRoute permission="inventory.view">
                          <StockMovementsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="inventory/low-stock"
                      element={
                        <ProtectedRoute permission="inventory.view">
                          <InventoryOverviewPage lowStockOnly />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="suppliers"
                      element={
                        <ProtectedRoute permission="catalogue.view">
                          <SuppliersDeferredPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="orders"
                      element={
                        <ProtectedRoute permission="orders.view">
                          <OrdersPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="orders/:id"
                      element={
                        <ProtectedRoute permission="orders.view">
                          <OrderDetailPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="payments"
                      element={
                        <ProtectedRoute permission="payments.view">
                          <PaymentsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="customers"
                      element={
                        <ProtectedRoute permission="customers.view">
                          <CustomersPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="coupons"
                      element={
                        <ProtectedRoute permission="coupons.manage">
                          <CouponsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="tax-settings"
                      element={
                        <ProtectedRoute permission="tax.manage">
                          <TaxSettingsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="banners"
                      element={
                        <ProtectedRoute permission="content.manage">
                          <BannersContentPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="shipping-settings"
                      element={
                        <ProtectedRoute permission="shipping.manage">
                          <ShippingSettingsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="payment-settings"
                      element={
                        <ProtectedRoute permission="settings.manage">
                          <PaymentSettingsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="staff-access"
                      element={
                        <ProtectedRoute permission="staff.manage">
                          <StaffAccessPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="reports"
                      element={
                        <ProtectedRoute permission="reports.view">
                          <ReportsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route path="notifications" element={<NotificationsPage />} />
                    <Route
                      path="activity-logs"
                      element={
                        <ProtectedRoute permission="logs.view">
                          <ActivityLogsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="website-settings"
                      element={
                        <ProtectedRoute permission="settings.manage">
                          <WebsiteSettingsPage />
                        </ProtectedRoute>
                      }
                    />
                  </Route>

                  {/* Staff Auth & Protected Staff Portal Routes */}
                  <Route path="/staff/login" element={<StaffLoginPage />} />
                  <Route path="/staff/forgot-password" element={<StaffForgotPasswordPage />} />
                  <Route path="/staff/reset-password" element={<StaffResetPasswordPage />} />

                  <Route
                    path="/staff"
                    element={
                      <StaffProtectedRoute>
                        <StaffLayout />
                      </StaffProtectedRoute>
                    }
                  >
                    <Route index element={<Navigate to="/staff/dashboard" replace />} />
                    <Route
                      path="dashboard"
                      element={
                        <StaffProtectedRoute permission="dashboard.view">
                          <StaffDashboardPage />
                        </StaffProtectedRoute>
                      }
                    />
                    <Route path="profile" element={<StaffProfilePage />} />
                    <Route
                      path="tasks"
                      element={
                        <StaffProtectedRoute anyPermission={['tasks.view', 'tasks.manage']}>
                          <StaffTasksPage />
                        </StaffProtectedRoute>
                      }
                    />
                    <Route
                      path="notifications"
                      element={
                        <StaffProtectedRoute permission="notifications.view">
                          <StaffNotificationsPage />
                        </StaffProtectedRoute>
                      }
                    />
                    <Route
                      path="orders"
                      element={
                        <StaffProtectedRoute permission="orders.view">
                          <StaffOrdersPage />
                        </StaffProtectedRoute>
                      }
                    />
                    <Route
                      path="orders/:orderId"
                      element={
                        <StaffProtectedRoute permission="orders.view">
                          <StaffOrderDetailPage />
                        </StaffProtectedRoute>
                      }
                    />
                    <Route
                      path="inventory"
                      element={
                        <StaffProtectedRoute permission="inventory.view">
                          <StaffInventoryPage />
                        </StaffProtectedRoute>
                      }
                    />
                    <Route
                      path="inventory/stock-adjustments"
                      element={
                        <StaffProtectedRoute permission="inventory.adjust">
                          <StaffStockAdjustmentsPage />
                        </StaffProtectedRoute>
                      }
                    />
                    <Route
                      path="products"
                      element={
                        <StaffProtectedRoute permission="catalogue.view">
                          <StaffProductsPage />
                        </StaffProtectedRoute>
                      }
                    />
                    <Route
                      path="products/:productId"
                      element={
                        <StaffProtectedRoute permission="catalogue.view">
                          <StaffProductDetailPage />
                        </StaffProtectedRoute>
                      }
                    />
                    <Route
                      path="customers"
                      element={
                        <StaffProtectedRoute permission="customers.view">
                          <StaffCustomersPage />
                        </StaffProtectedRoute>
                      }
                    />
                    <Route
                      path="customers/:customerId"
                      element={
                        <StaffProtectedRoute permission="customers.view">
                          <StaffCustomerDetailPage />
                        </StaffProtectedRoute>
                      }
                    />
                    <Route
                      path="shipments"
                      element={
                        <StaffProtectedRoute permission="shipments.view">
                          <StaffShipmentsPage />
                        </StaffProtectedRoute>
                      }
                    />
                    <Route
                      path="support"
                      element={
                        <StaffProtectedRoute anyPermission={['support.view', 'support.manage']}>
                          <StaffSupportPage />
                        </StaffProtectedRoute>
                      }
                    />
                    <Route
                      path="reports"
                      element={
                        <StaffProtectedRoute permission="reports.view">
                          <StaffReportsPage />
                        </StaffProtectedRoute>
                      }
                    />
                    <Route
                      path="activity"
                      element={
                        <StaffProtectedRoute anyPermission={['logs.view', 'activity.view_own']}>
                          <StaffActivityPage />
                        </StaffProtectedRoute>
                      }
                    />
                  </Route>

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </BrowserRouter>
            </WishlistProvider>
          </CartProvider>
        </StoreConfigProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
