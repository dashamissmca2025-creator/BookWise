import { Link } from 'react-router-dom';
import { ShieldAlert, LogOut } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/Button';

export function AccessDeniedPage({ reason, portalLink = '/', portalLabel = 'Back to Storefront' }) {
  const { profile, role, signOut } = useAuth();

  return (
    <main className="min-h-screen flex items-center justify-center bg-surface-ivory px-4 py-10">
      <div className="w-full max-w-lg rounded-editorial border border-border-soft bg-surface-white p-8 shadow-soft text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-status-error/10 text-status-error">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 font-serif text-3xl font-semibold text-ink-primary">Access Denied</h1>
        <p className="mt-2 text-sm text-ink-secondary">{reason}</p>

        {profile && (
          <div className="mt-5 rounded-editorial border border-border-soft bg-surface-warm/60 p-3.5 text-left text-xs text-ink-secondary space-y-1">
            <p>
              <span className="font-semibold text-ink-primary">Signed in as:</span> {profile.email}
            </p>
            <p>
              <span className="font-semibold text-ink-primary">Assigned Role:</span> {role?.name || 'None'} (
              {profile.is_active ? 'Active' : 'Inactive'})
            </p>
            <p className="pt-1 text-ink-muted">
              If this is your first administrator account, complete the manual SQL promotion step in{' '}
              <code>database_setup.sql</code> (Section 32) or ask an existing Admin to assign approved permissions.
            </p>
          </div>
        )}

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to={portalLink}>
            <Button variant="outline">{portalLabel}</Button>
          </Link>
          <Button variant="secondary" onClick={signOut}>
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign Out
          </Button>
        </div>
      </div>
    </main>
  );
}
