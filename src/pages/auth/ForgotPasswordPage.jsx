import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail } from 'lucide-react';
import logoImg from '@/assets/bookwise-logo.png';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/Button';
import { FormField, Input } from '@/components/FormControls';

export function ForgotPasswordPage() {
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
      await sendPasswordReset(email.trim(), '/admin/reset-password');
      setSent(true);
    } catch (err) {
      setError(err.message || 'Unable to send password reset email.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-surface-ivory px-4 py-10">
      <div className="w-full max-w-md rounded-editorial border border-border-soft bg-surface-white p-8 shadow-soft">
        <div className="flex flex-col items-center text-center">
          <img src={logoImg} alt="BookWise" className="h-20 w-auto object-contain" />
          <h1 className="mt-4 font-serif text-3xl font-semibold text-ink-primary">Reset Password</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Enter your administrator email to receive a Supabase recovery link.
          </p>
        </div>

        {error && (
          <div role="alert" className="mt-5 rounded-editorial border border-status-error/30 bg-status-error/5 p-3 text-xs text-status-error">
            {error}
          </div>
        )}

        {sent ? (
          <div className="mt-6 space-y-4 rounded-editorial border border-status-success/30 bg-status-success/5 p-4 text-sm text-ink-primary">
            <p className="font-medium">Recovery email requested.</p>
            <p className="text-xs text-ink-secondary">
              If an account exists for <span className="font-medium">{email}</span> and email auth is configured in
              Supabase, a reset link has been sent.
            </p>
            <Link to="/admin/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-forest hover:underline">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <FormField label="Email Address" htmlFor="reset-email" required>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" aria-hidden="true" />
                <Input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@bookwise.example"
                  className="pl-9"
                />
              </div>
            </FormField>
            <Button type="submit" loading={submitting} className="w-full">
              Send Recovery Email
            </Button>
            <div className="text-center">
              <Link to="/admin/login" className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-brand-forest">
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
              </Link>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
