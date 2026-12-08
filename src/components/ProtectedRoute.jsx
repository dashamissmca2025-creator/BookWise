import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { resolveResetPasswordPath } from '@/lib/authRecovery';
import { isSupabaseConfigured } from '@/lib/supabaseClient';
import { LoadingState } from './StateViews';
import { SetupGuidePage } from '@/pages/auth/SetupGuidePage';
import { AccessDeniedPage } from '@/pages/auth/AccessDeniedPage';

export function ProtectedRoute({ permission, children }) {
  const { loading, isAuthenticated, hasRecoverySession, isAdmin, isOperationalStaff, hasPermission, authError } = useAuth();
  const location = useLocation();

  if (!isSupabaseConfigured) {
    return <SetupGuidePage />;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-ivory p-6">
        <div className="w-full max-w-md">
          <LoadingState label="Verifying BookWise administrator session..." />
        </div>
      </div>
    );
  }

  if (hasRecoverySession) {
    return <Navigate to={resolveResetPasswordPath(location.pathname)} replace />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  if (isOperationalStaff && !isAdmin) {
    return (
      <AccessDeniedPage
        reason="Administrator privileges are required for /admin routes. Operational staff should use the BookWise Staff Portal."
        portalLink="/staff"
        portalLabel="Go to Staff Portal"
      />
    );
  }

  if (!isAdmin) {
    return <AccessDeniedPage reason={authError || 'Your account does not have active administrator access.'} />;
  }

  if (permission && !hasPermission(permission)) {
    return (
      <AccessDeniedPage
        reason={`Access denied: your role does not have the "${permission}" permission approved for this section.`}
      />
    );
  }

  return children;
}

export function StaffProtectedRoute({ permission, anyPermission, children }) {
  const { loading, isAuthenticated, hasRecoverySession, isAuthorizedStaff, profile, role, hasPermission, authError } = useAuth();
  const location = useLocation();

  if (!isSupabaseConfigured) {
    return <SetupGuidePage />;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-ivory p-6">
        <div className="w-full max-w-md">
          <LoadingState label="Verifying BookWise staff session and permissions..." />
        </div>
      </div>
    );
  }

  if (hasRecoverySession) {
    return <Navigate to={resolveResetPasswordPath(location.pathname)} replace />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/staff/login" state={{ from: location }} replace />;
  }

  if (profile && !profile.is_active) {
    return (
      <AccessDeniedPage
        reason="Your staff account has been deactivated. Contact an administrator if you require access."
      />
    );
  }

  if (!isAuthorizedStaff || !role?.is_staff) {
    return (
      <AccessDeniedPage
        reason={
          authError ||
          'Staff Portal access is restricted to approved operational staff accounts. Customer accounts cannot enter staff workflows.'
        }
      />
    );
  }

  if (anyPermission && !anyPermission.some((perm) => hasPermission(perm))) {
    return (
      <AccessDeniedPage
        reason={`Permission denied: your account does not hold any required permission (${anyPermission.join(', ')}).`}
        portalLink="/staff/dashboard"
        portalLabel="Back to Staff Dashboard"
      />
    );
  }

  if (permission && !hasPermission(permission)) {
    return (
      <AccessDeniedPage
        reason={`Permission denied: your account does not hold the "${permission}" permission required for this workspace.`}
        portalLink="/staff"
        portalLabel="Back to Staff Dashboard"
      />
    );
  }

  return children;
}

export function CustomerProtectedRoute({ children }) {
  const { loading, isAuthenticated, hasRecoverySession, profile, authError } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-16">
        <LoadingState label="Checking your BookWise account..." />
      </div>
    );
  }

  if (hasRecoverySession) {
    return <Navigate to="/reset-password" replace />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (profile && !profile.is_active) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="font-serif text-3xl font-semibold text-ink-primary">Account Inactive</h1>
        <p className="mt-2 text-sm text-ink-secondary">
          {authError || 'Your account is currently inactive. Please contact BookWise customer support.'}
        </p>
      </div>
    );
  }

  return children;
}
