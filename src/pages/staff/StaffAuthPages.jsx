import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import logoImg from '@/assets/bookwise-logo.png';
import { useAuth } from '@/context/AuthContext';
import { isSupabaseConfigured } from '@/lib/supabaseClient';
import { Button } from '@/components/Button';
import { FormField, Input } from '@/components/FormControls';
import { SetupGuidePage } from '@/pages/auth/SetupGuidePage';

export function StaffLoginPage() {
  const { signIn, isAuthenticated, isAuthorizedStaff, isCustomer, profile, loading, signOut } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isSupabaseConfigured) {
    return <SetupGuidePage />;
  }

  if (!loading && isAuthenticated && isAuthorizedStaff) {
    const dest = location.state?.from?.pathname?.startsWith('/staff')
      ? location.state.from.pathname
      : '/staff/dashboard';
    return <Navigate to={dest} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      setError(err.message || 'Sign-in failed. Verify your staff email and password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-surface-ivory px-4 py-10">
      <div className="w-full max-w-md rounded-editorial border border-border-soft bg-surface-white p-8 shadow-soft">
        <div className="flex flex-col items-center text-center">
          <img src={logoImg} alt="BookWise — Read, Shop, Explore" className="h-24 w-auto object-contain" />
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-sage">
            Operations &amp; Fulfilment
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-ink-primary">Staff Portal Sign In</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Sign in with your approved BookWise Manager, Inventory Staff, or Order Staff account.
          </p>
        </div>

        {!loading && isAuthenticated && !isAuthorizedStaff && (
          <div
            role="alert"
            className="mt-5 rounded-editorial border border-status-error/30 bg-status-error/5 p-3.5 text-xs text-status-error space-y-2"
          >
            <p className="font-semibold">
              {profile && !profile.is_active
                ? 'Your staff account is currently inactive.'
                : isCustomer
                  ? 'Customer accounts cannot access the BookWise Staff Portal.'
                  : 'Your account is not authorized for staff operations.'}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link to="/" className="font-medium underline text-ink-primary">
                Go to Storefront
              </Link>
              <button type="button" onClick={signOut} className="font-medium underline">
                Sign out and switch account
              </button>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-editorial border border-status-error/30 bg-status-error/5 px-3.5 py-2.5 text-xs font-medium text-status-error"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <FormField label="Staff Email Address" htmlFor="staff-login-email" required>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" aria-hidden="true" />
              <Input
                id="staff-login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@bookwise.example"
                className="pl-9"
              />
            </div>
          </FormField>

          <FormField label="Password" htmlFor="staff-login-password" required>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" aria-hidden="true" />
              <Input
                id="staff-login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="pl-9 pr-10"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-2.5 rounded p-1 text-ink-muted hover:text-ink-primary"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </FormField>

          <div className="flex items-center justify-between text-xs">
            <Link to="/" className="text-ink-muted hover:text-brand-forest">
              &larr; Storefront
            </Link>
            <Link to="/staff/forgot-password" className="font-medium text-brand-forest hover:underline">
              Forgot password?
            </Link>
          </div>

          <Button type="submit" loading={submitting} className="w-full">
            Sign In to Staff Portal
          </Button>
        </form>

        <p className="mt-6 border-t border-border-soft pt-4 text-center text-xs text-ink-muted">
          Staff accounts are provisioned by BookWise Administration. Public staff registration is disabled.
        </p>
      </div>
    </main>
  );
}

export function StaffForgotPasswordPage() {
  const { sendPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      await sendPasswordReset(email.trim(), '/staff/reset-password');
      setSent(true);
    } catch (err) {
      setError(err.message || 'Unable to process password reset request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-surface-ivory px-4 py-10">
      <div className="w-full max-w-md rounded-editorial border border-border-soft bg-surface-white p-8 shadow-soft">
        <div className="flex flex-col items-center text-center">
          <img src={logoImg} alt="BookWise" className="h-20 w-auto object-contain" />
          <h1 className="mt-4 font-serif text-3xl font-semibold text-ink-primary">Staff Password Recovery</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Enter your email address to request a Supabase recovery link.
          </p>
        </div>

        {error && (
          <div role="alert" className="mt-5 rounded-editorial border border-status-error/30 bg-status-error/5 p-3 text-xs text-status-error">
            {error}
          </div>
        )}

        {sent ? (
          <div className="mt-6 space-y-4 rounded-editorial border border-status-success/30 bg-status-success/5 p-4 text-sm text-ink-primary">
            <p className="font-medium">Recovery request received.</p>
            <p className="text-xs text-ink-secondary">
              If an active account is associated with that email address, a password recovery link has been sent.
            </p>
            <Link to="/staff/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-forest hover:underline">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Staff Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <FormField label="Email Address" htmlFor="staff-reset-email" required>
              <Input
                id="staff-reset-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@bookwise.example"
              />
            </FormField>
            <Button type="submit" loading={submitting} className="w-full">
              Send Recovery Link
            </Button>
            <div className="text-center">
              <Link to="/staff/login" className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-brand-forest">
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Staff Sign In
              </Link>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}

export function StaffResetPasswordPage() {
  const { updatePassword } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await updatePassword(password);
      setDone(true);
    } catch (err) {
      setError(err.message || 'Unable to update password. Request a fresh recovery link if expired.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-surface-ivory px-4 py-10">
      <div className="w-full max-w-md rounded-editorial border border-border-soft bg-surface-white p-8 shadow-soft">
        <div className="flex flex-col items-center text-center">
          <img src={logoImg} alt="BookWise" className="h-20 w-auto object-contain" />
          <h1 className="mt-4 font-serif text-3xl font-semibold text-ink-primary">Set New Staff Password</h1>
        </div>

        {error && (
          <div role="alert" className="mt-5 rounded-editorial border border-status-error/30 bg-status-error/5 p-3 text-xs text-status-error">
            {error}
          </div>
        )}

        {done ? (
          <div className="mt-6 space-y-4 rounded-editorial border border-status-success/30 bg-status-success/5 p-4 text-sm">
            <p className="font-semibold text-ink-primary">Password updated successfully.</p>
            <Link to="/staff/login" className="inline-block text-xs font-semibold text-brand-forest hover:underline">
              Continue to Staff Sign In &rarr;
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <FormField label="New Password" htmlFor="staff-new-pass" required hint="Minimum 8 characters.">
              <Input
                id="staff-new-pass"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </FormField>
            <FormField label="Confirm Password" htmlFor="staff-confirm-pass" required>
              <Input
                id="staff-confirm-pass"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </FormField>
            <Button type="submit" loading={submitting} className="w-full">
              Update Password
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}
