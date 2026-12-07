import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Lock, Mail } from 'lucide-react';
import logoImg from '@/assets/bookwise-logo.png';
import { useAuth } from '@/context/AuthContext';
import { isSupabaseConfigured } from '@/lib/supabaseClient';
import { Button } from '@/components/Button';
import { FormField, Input } from '@/components/FormControls';
import { SetupGuidePage } from './SetupGuidePage';

export function LoginPage() {
  const { signIn, isAuthenticated, isAdmin, isAuthorizedStaff, loading } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isSupabaseConfigured) {
    return <SetupGuidePage />;
  }

  if (!loading && isAuthenticated && isAdmin) {
    const redirectTo = location.state?.from?.pathname || '/admin';
    return <Navigate to={redirectTo} replace />;
  }

  if (!loading && isAuthenticated && isAuthorizedStaff && !isAdmin) {
    return <Navigate to="/staff" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      setError(err.message || 'Sign-in failed. Verify your email and password.');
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
            Store Administration
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-ink-primary">Admin Sign In</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Sign in with your authorized BookWise administrator account.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-editorial border border-status-error/30 bg-status-error/5 px-3.5 py-2.5 text-xs font-medium text-status-error"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <FormField label="Email Address" htmlFor="login-email" required>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" aria-hidden="true" />
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@bookwise.example"
                className="pl-9"
              />
            </div>
          </FormField>

          <FormField label="Password" htmlFor="login-password" required>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" aria-hidden="true" />
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="pl-9"
              />
            </div>
          </FormField>

          <div className="flex items-center justify-end">
            <Link to="/admin/forgot-password" className="text-xs font-medium text-brand-forest hover:underline">
              Forgot password?
            </Link>
          </div>

          <Button type="submit" loading={submitting} className="w-full">
            Sign In to Admin Panel
          </Button>
        </form>

        <p className="mt-6 border-t border-border-soft pt-4 text-center text-xs text-ink-muted">
          Access is enforced via Supabase Auth and PostgreSQL Row Level Security.
        </p>
      </div>
    </main>
  );
}
