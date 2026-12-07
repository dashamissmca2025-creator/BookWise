import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock, Mail, User } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Button } from '@/components/Button';
import { Checkbox, FormField, Input } from '@/components/FormControls';

export function CustomerLoginPage() {
  const { signIn, isAuthenticated, isAdmin, isAuthorizedStaff, loading } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!loading && isAuthenticated) {
    const dest =
      location.state?.from?.pathname || (isAdmin ? '/admin' : isAuthorizedStaff ? '/staff' : '/account');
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
      setError(err.message || 'Invalid email or password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-editorial border border-border-soft bg-surface-white p-7 shadow-soft">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-sage">Welcome Back</p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-ink-primary">Sign In</h1>
        <p className="mt-1 text-sm text-ink-secondary">Access your wishlist, saved addresses, and BookWise orders.</p>

        {error && (
          <div role="alert" className="mt-4 rounded-editorial border border-status-error/30 bg-status-error/5 p-3 text-xs text-status-error">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <FormField label="Email Address" htmlFor="cust-login-email" required>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" />
              <Input
                id="cust-login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-9"
              />
            </div>
          </FormField>

          <FormField label="Password" htmlFor="cust-login-pass" required>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" />
              <Input
                id="cust-login-pass"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-9"
              />
            </div>
          </FormField>

          <div className="flex justify-end">
            <Link to="/forgot-password" className="text-xs font-medium text-brand-forest hover:underline">
              Forgot password?
            </Link>
          </div>

          <Button type="submit" loading={submitting} className="w-full">
            Sign In
          </Button>
        </form>

        <p className="mt-6 border-t border-border-soft pt-4 text-center text-xs text-ink-secondary">
          New to BookWise?{' '}
          <Link to="/register" className="font-semibold text-brand-forest hover:underline">
            Create an account
          </Link>
        </p>
        <p className="mt-2 text-center text-[11px] text-ink-muted">
          Store administrator?{' '}
          <Link to="/admin/login" className="font-medium text-brand-forest hover:underline">
            Open Admin Sign In →
          </Link>
        </p>
      </div>
    </div>
  );
}

export function CustomerRegisterPage() {
  const { signUp, isAuthenticated, loading } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [needsEmailConfirm, setNeedsEmailConfirm] = useState(false);

  if (!loading && isAuthenticated) {
    return <Navigate to="/account" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!fullName.trim()) return setError('Full name is required.');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    if (password !== confirmPassword) return setError('Passwords do not match.');
    if (!acceptedTerms) return setError('Please agree to the Terms & Conditions and Privacy Policy.');

    setSubmitting(true);
    try {
      const res = await signUp({ email: email.trim(), password, fullName: fullName.trim() });
      if (res?.session) {
        toast.success('Welcome to BookWise', 'Your account has been created.');
        navigate('/account', { replace: true });
      } else {
        setNeedsEmailConfirm(true);
      }
    } catch (err) {
      setError(err.message || 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-editorial border border-border-soft bg-surface-white p-7 shadow-soft">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-sage">Join BookWise</p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-ink-primary">Create Account</h1>
        <p className="mt-1 text-sm text-ink-secondary">Enjoy saved reading lists, faster checkout, and order tracking.</p>

        {error && (
          <div role="alert" className="mt-4 rounded-editorial border border-status-error/30 bg-status-error/5 p-3 text-xs text-status-error">
            {error}
          </div>
        )}

        {needsEmailConfirm ? (
          <div className="mt-5 rounded-editorial border border-status-success/30 bg-status-success/5 p-4 text-sm space-y-2">
            <p className="font-semibold text-ink-primary">Check your email to confirm registration</p>
            <p className="text-xs text-ink-secondary">
              We sent a verification link to <strong>{email}</strong>. Once verified, sign in to continue.
            </p>
            <Link to="/login" className="inline-block text-xs font-semibold text-brand-forest underline">
              Go to Sign In →
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <FormField label="Full Name" htmlFor="reg-name" required>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" />
                <Input id="reg-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="pl-9" />
              </div>
            </FormField>

            <FormField label="Email Address" htmlFor="reg-email" required>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" />
                <Input id="reg-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="pl-9" />
              </div>
            </FormField>

            <FormField label="Password" htmlFor="reg-pass" required hint="Minimum 8 characters.">
              <Input id="reg-pass" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </FormField>

            <FormField label="Confirm Password" htmlFor="reg-confirm" required>
              <Input id="reg-confirm" type="password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
            </FormField>

            <Checkbox
              id="reg-terms"
              label={
                <span>
                  I accept the{' '}
                  <Link to="/terms-and-conditions" className="underline text-brand-forest">Terms &amp; Conditions</Link> and{' '}
                  <Link to="/privacy-policy" className="underline text-brand-forest">Privacy Policy</Link>.
                </span>
              }
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
            />

            <Button type="submit" loading={submitting} className="w-full">
              Create Account
            </Button>
          </form>
        )}

        <p className="mt-6 border-t border-border-soft pt-4 text-center text-xs text-ink-secondary">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-brand-forest hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}

export function CustomerForgotPasswordPage() {
  const { sendPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await sendPasswordReset(email.trim(), '/reset-password');
      setSent(true);
    } catch (err) {
      setError(err.message || 'Unable to process password recovery.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-editorial border border-border-soft bg-surface-white p-7 shadow-soft">
        <h1 className="font-serif text-3xl font-semibold text-ink-primary">Forgot Password</h1>
        <p className="mt-1 text-sm text-ink-secondary">Enter your email address to request a recovery link.</p>

        {error && (
          <div role="alert" className="mt-4 rounded-editorial border border-status-error/30 bg-status-error/5 p-3 text-xs text-status-error">
            {error}
          </div>
        )}

        {sent ? (
          <div className="mt-5 space-y-3 rounded-editorial border border-status-success/30 bg-status-success/5 p-4 text-xs">
            <p className="font-semibold text-ink-primary">Recovery request submitted.</p>
            <p className="text-ink-secondary">
              If an account is associated with that email and password recovery is configured, a reset link will arrive shortly.
            </p>
            <Link to="/login" className="inline-flex items-center gap-1 font-semibold text-brand-forest hover:underline">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <FormField label="Email Address" htmlFor="cfp-email" required>
              <Input id="cfp-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </FormField>
            <Button type="submit" loading={submitting} className="w-full">
              Send Reset Link
            </Button>
            <div className="text-center">
              <Link to="/login" className="text-xs text-ink-secondary hover:text-brand-forest">
                Back to Sign In
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export function CustomerResetPasswordPage() {
  const { updatePassword } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    setSubmitting(true);
    try {
      await updatePassword(password);
      toast.success('Password updated', 'Please sign in with your new password.');
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-editorial border border-border-soft bg-surface-white p-7 shadow-soft">
        <h1 className="font-serif text-3xl font-semibold text-ink-primary">Set New Password</h1>
        {error && (
          <div role="alert" className="mt-4 rounded-editorial border border-status-error/30 bg-status-error/5 p-3 text-xs text-status-error">
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <FormField label="New Password" htmlFor="crp-pw" required>
            <Input id="crp-pw" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </FormField>
          <FormField label="Confirm Password" htmlFor="crp-pw2" required>
            <Input id="crp-pw2" type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </FormField>
          <Button type="submit" loading={submitting} className="w-full">
            Update Password
          </Button>
        </form>
      </div>
    </div>
  );
}
