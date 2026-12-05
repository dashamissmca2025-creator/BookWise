import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import logoImg from '@/assets/bookwise-logo.png';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Button } from '@/components/Button';
import { FormField, Input } from '@/components/FormControls';

export function ResetPasswordPage() {
  const { updatePassword } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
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
      toast.success('Password updated', 'You can now continue with your new password.');
      navigate('/admin/login', { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to update password. Ensure your recovery link is valid.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-surface-ivory px-4 py-10">
      <div className="w-full max-w-md rounded-editorial border border-border-soft bg-surface-white p-8 shadow-soft">
        <div className="flex flex-col items-center text-center">
          <img src={logoImg} alt="BookWise" className="h-20 w-auto object-contain" />
          <h1 className="mt-4 font-serif text-3xl font-semibold text-ink-primary">Set New Password</h1>
          <p className="mt-1 text-sm text-ink-secondary">Choose a strong password for your administrator account.</p>
        </div>

        {error && (
          <div role="alert" className="mt-5 rounded-editorial border border-status-error/30 bg-status-error/5 p-3 text-xs text-status-error">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <FormField label="New Password" htmlFor="new-password" required hint="Minimum 8 characters.">
            <Input
              id="new-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </FormField>
          <FormField label="Confirm Password" htmlFor="confirm-password" required>
            <Input
              id="confirm-password"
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
      </div>
    </main>
  );
}
