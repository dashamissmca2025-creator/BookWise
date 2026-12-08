import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react';
import logoImg from '@/assets/bookwise-logo.png';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { parseRecoveryUrlState, validatePasswordResetInput } from '@/lib/authRecovery';
import { Button } from '@/components/Button';
import { FormField, Input } from '@/components/FormControls';
import { LoadingState } from '@/components/StateViews';

export function ResetPasswordPanel({
  title = 'Set New Password',
  subtitle = 'Enter a strong new password for your BookWise account.',
  loginPath = '/login',
  forgotPasswordPath = '/forgot-password',
  showLogo = false,
  wrappedInMain = false,
}) {
  const { loading, hasRecoverySession, recoveryError, clearRecoveryError, updatePassword } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState('');

  const urlState = parseRecoveryUrlState(location.search, location.hash);
  const linkProblem = !completed ? (urlState.urlError || recoveryError || '') : '';
  const hasValidRecovery = completed || (!linkProblem && hasRecoverySession);

  useEffect(() => {
    if (!completed) return undefined;
    const timer = setTimeout(() => {
      navigate(loginPath, {
        replace: true,
        state: {
          passwordResetSuccess: true,
          message: 'Password updated successfully. Please sign in manually with your email and new password.',
        },
      });
    }, 1200);
    return () => clearTimeout(timer);
  }, [completed, loginPath, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || completed) return;
    setError('');

    const validation = validatePasswordResetInput(password, confirmPassword);
    if (!validation.valid) {
      setError(validation.error);
      return;
    }

    setSubmitting(true);
    try {
      await updatePassword(password);
      setPassword('');
      setConfirmPassword('');
      setCompleted(true);
      toast.success('Password Updated Successfully', 'Please sign in with your email and new password.');
    } catch (err) {
      setError(err.message || 'Unable to update password. Please request a fresh recovery link.');
    } finally {
      setSubmitting(false);
    }
  };

  const cardBody = loading ? (
    <LoadingState label="Verifying your password recovery link..." />
  ) : completed ? (
    <div className="space-y-4 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-status-success/15 text-status-success">
        <CheckCircle2 className="h-6 w-6" />
      </div>
      <div className="space-y-1">
        <h1 className="font-serif text-3xl font-semibold text-ink-primary">Password Updated Successfully</h1>
        <p className="text-sm text-ink-secondary">
          Your temporary recovery session has been signed out. Redirecting you to Sign In so you can log in manually with your new password...
        </p>
      </div>
      <Button
        type="button"
        className="w-full"
        onClick={() =>
          navigate(loginPath, {
            replace: true,
            state: {
              passwordResetSuccess: true,
              message: 'Password updated successfully. Please sign in manually with your email and new password.',
            },
          })
        }
      >
        Continue to Sign In
      </Button>
    </div>
  ) : !hasValidRecovery ? (
    <div className="space-y-5">
      {showLogo && (
        <div className="flex flex-col items-center text-center">
          <img src={logoImg} alt="BookWise" className="h-20 w-auto object-contain" />
        </div>
      )}
      <div role="alert" className="rounded-editorial border border-status-error/30 bg-status-error/5 p-4 text-sm space-y-2">
        <div className="flex items-start gap-2.5 text-status-error">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-ink-primary">Recovery Link Invalid or Expired</p>
            <p className="text-xs text-ink-secondary mt-1">
              {linkProblem ||
                'No active password recovery session was found. Open the reset link from your email or request a fresh recovery link.'}
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-2.5">
        <Link to={forgotPasswordPath} onClick={() => clearRecoveryError?.()}>
          <Button type="button" className="w-full">
            Request New Recovery Link
          </Button>
        </Link>
        <div className="text-center pt-1">
          <Link to={loginPath} className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-brand-forest">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  ) : (
    <div>
      <div className={showLogo ? 'flex flex-col items-center text-center' : ''}>
        {showLogo && <img src={logoImg} alt="BookWise" className="h-20 w-auto object-contain" />}
        <h1 className={`${showLogo ? 'mt-4' : ''} font-serif text-3xl font-semibold text-ink-primary`}>{title}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{subtitle}</p>
      </div>

      {error && (
        <div role="alert" className="mt-5 rounded-editorial border border-status-error/30 bg-status-error/5 p-3 text-xs text-status-error">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <FormField label="New Password" htmlFor="reset-new-password" required hint="Minimum 8 characters.">
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" aria-hidden="true" />
            <Input
              id="reset-new-password"
              type={showNewPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter new password"
              className="pl-9 pr-10"
              disabled={submitting}
            />
            <button
              type="button"
              aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
              onClick={() => setShowNewPassword((prev) => !prev)}
              className="absolute right-2.5 top-2.5 rounded p-1 text-ink-muted hover:text-ink-primary"
            >
              {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </FormField>

        <FormField label="Confirm New Password" htmlFor="reset-confirm-password" required>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" aria-hidden="true" />
            <Input
              id="reset-confirm-password"
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="pl-9 pr-10"
              disabled={submitting}
            />
            <button
              type="button"
              aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              className="absolute right-2.5 top-2.5 rounded p-1 text-ink-muted hover:text-ink-primary"
            >
              {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </FormField>

        <Button type="submit" loading={submitting} disabled={submitting} className="w-full">
          Update Password
        </Button>
      </form>
    </div>
  );

  const container = (
    <div className="w-full max-w-md rounded-editorial border border-border-soft bg-surface-white p-7 sm:p-8 shadow-soft">
      {cardBody}
    </div>
  );

  if (wrappedInMain) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-surface-ivory px-4 py-10">
        {container}
      </main>
    );
  }

  return <div className="mx-auto flex max-w-md justify-center px-4 py-14">{container}</div>;
}
