import { Database, KeyRound, ShieldCheck } from 'lucide-react';
import logoImg from '@/assets/bookwise-logo.png';

export function SetupGuidePage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-surface-ivory px-4 py-10">
      <div className="w-full max-w-2xl rounded-editorial border border-border-soft bg-surface-white p-8 shadow-soft">
        <div className="flex flex-col items-center text-center">
          <img src={logoImg} alt="BookWise" className="h-20 w-auto object-contain" />
          <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-sage">
            Environment Setup Required
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-ink-primary">
            Connect Supabase to Launch BookWise Admin
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">
            Supabase environment variables are not configured yet. Complete the manual setup steps below to connect your
            PostgreSQL database and authentication.
          </p>
        </div>

        <ol className="mt-6 space-y-4 text-sm text-ink-secondary">
          <li className="flex gap-3 rounded-editorial border border-border-soft bg-surface-ivory/60 p-4">
            <Database className="h-5 w-5 shrink-0 text-brand-forest mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-ink-primary">1. Execute database_setup.sql in Supabase</p>
              <p className="mt-1 text-xs leading-relaxed">
                Open your Supabase project → <strong>SQL Editor</strong> → <strong>New Query</strong> → paste the
                contents of <code>database_setup.sql</code> from the project root and run it, then verify the verification
                queries at the bottom of the script.
              </p>
            </div>
          </li>

          <li className="flex gap-3 rounded-editorial border border-border-soft bg-surface-ivory/60 p-4">
            <KeyRound className="h-5 w-5 shrink-0 text-brand-forest mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-ink-primary">2. Create .env.local from .env.example</p>
              <p className="mt-1 text-xs leading-relaxed">
                Copy <code>.env.example</code> to <code>.env</code> (or <code>.env.local</code>) and add your{' '}
                <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> (never add{' '}
                <code>service_role</code> keys to frontend code), then restart Vite.
              </p>
            </div>
          </li>

          <li className="flex gap-3 rounded-editorial border border-border-soft bg-surface-ivory/60 p-4">
            <ShieldCheck className="h-5 w-5 shrink-0 text-brand-forest mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-ink-primary">3. Provision First Administrator Manually</p>
              <p className="mt-1 text-xs leading-relaxed">
                In Supabase Dashboard → <strong>Authentication → Users</strong>, create your admin user, then run the
                promotion SQL documented in Section 32 of <code>database_setup.sql</code>.
              </p>
            </div>
          </li>
        </ol>
      </div>
    </main>
  );
}
