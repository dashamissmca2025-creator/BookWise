import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { buildAppUrl } from '@/config/appConfig';
import { isSupabaseConfigured, supabase } from '@/lib/supabaseClient';

function normalizeAuthErrorMessage(err) {
  const raw = String(err?.message || '').trim();
  const lower = raw.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Invalid email or password. Please check your credentials or use "Forgot password".';
  }
  if (lower.includes('email not confirmed')) {
    return 'Email address is not verified yet. Please check your inbox and click the confirmation link before signing in.';
  }
  if (lower.includes('too many requests') || err?.status === 429) {
    return 'Too many sign-in attempts. Please wait a minute and try again.';
  }
  if (lower.includes('user banned') || lower.includes('user is banned')) {
    return 'This account has been deactivated. Contact BookWise support or Administration.';
  }
  return raw || 'Authentication failed. Please check your credentials and try again.';
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [staffProfile, setStaffProfile] = useState(null);
  const [role, setRole] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  const loadUserAccess = useCallback(async (currentSession) => {
    if (!supabase || !currentSession?.user) {
      setProfile(null);
      setStaffProfile(null);
      setRole(null);
      setPermissions([]);
      setAuthError(null);
      setLoading(false);
      return;
    }

    try {
      setAuthError(null);
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('id, email, full_name, phone, avatar_path, last_login_at, is_active, role_id, created_at, roles ( id, code, name, is_staff )')
        .eq('id', currentSession.user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      if (!profileData) {
        setProfile(null);
        setStaffProfile(null);
        setRole(null);
        setPermissions([]);
        setAuthError(
          'Your user account has no profile record yet. Ensure database_setup.sql was executed before creating users.'
        );
        setLoading(false);
        return;
      }

      const resolvedRole = profileData.roles || null;
      setProfile(profileData);
      setRole(resolvedRole);

      if (!profileData.is_active || !resolvedRole?.is_staff) {
        setStaffProfile(null);
        setPermissions([]);
        setLoading(false);
        return;
      }

      // Load extended staff metadata if Phase 3 table exists (safe fallback if pending execution)
      try {
        const { data: spData, error: spErr } = await supabase
          .from('staff_profiles')
          .select('*')
          .eq('user_id', currentSession.user.id)
          .maybeSingle();
        if (!spErr) {
          setStaffProfile(spData || null);
        } else {
          setStaffProfile(null);
        }
      } catch {
        setStaffProfile(null);
      }

      // Resolve effective permissions (supports per-user overrides & deny precedence via Phase 3 RPC)
      let resolvedPerms = null;
      try {
        const { data: rpcPerms, error: rpcErr } = await supabase.rpc('get_my_effective_permissions');
        if (!rpcErr && Array.isArray(rpcPerms)) {
          resolvedPerms = rpcPerms.map((row) => row.permission_key).filter(Boolean);
        }
      } catch {
        resolvedPerms = null;
      }

      if (resolvedPerms !== null) {
        setPermissions(resolvedPerms);
      } else if (resolvedRole.code === 'admin') {
        const { data: allPerms, error: permErr } = await supabase.from('permissions').select('key');
        if (permErr) throw permErr;
        setPermissions((allPerms || []).map((p) => p.key));
      } else {
        const { data: rolePerms, error: rpErr } = await supabase
          .from('role_permissions')
          .select('permissions ( key )')
          .eq('role_id', resolvedRole.id);
        if (rpErr) throw rpErr;
        setPermissions((rolePerms || []).map((rp) => rp.permissions?.key).filter(Boolean));
      }
    } catch (err) {
      setAuthError(err.message || 'Failed to verify user permissions.');
      setStaffProfile(null);
      setPermissions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return undefined;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setSession(data?.session ?? null);
        loadUserAccess(data?.session ?? null);
      })
      .catch(() => {
        if (mounted) {
          setSession(null);
          setLoading(false);
        }
      });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      loadUserAccess(nextSession);
    });

    // Re-verify account status & permissions on tab focus so deactivated staff lose access immediately
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        supabase.auth
          .getSession()
          .then(({ data }) => {
            if (mounted && data?.session) {
              loadUserAccess(data.session);
            }
          })
          .catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      mounted = false;
      document.removeEventListener('visibilitychange', handleVisibility);
      authListener?.subscription?.unsubscribe();
    };
  }, [loadUserAccess]);

  const signIn = useCallback(async (email, password) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const cleanEmail = String(email || '').trim().toLowerCase();
    const rawPassword = String(password || '');
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Please enter a valid email address.');
    }
    if (!rawPassword) {
      throw new Error('Please enter your password.');
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password: rawPassword,
    });
    if (error) {
      throw new Error(normalizeAuthErrorMessage(error));
    }
    return data;
  }, []);

  const signUp = useCallback(async ({ email, password, fullName }) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: buildAppUrl('/login'),
      },
    });
    if (error) throw error;
    return data;
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setStaffProfile(null);
    setRole(null);
    setPermissions([]);
  }, []);

  const sendPasswordReset = useCallback(async (email, redirectPath = '/reset-password') => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const redirectTo = buildAppUrl(redirectPath);
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) throw error;
  }, []);

  const updatePassword = useCallback(async (newPassword) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
  }, []);

  const hasPermission = useCallback(
    (permKey) => {
      if (!profile?.is_active || !role?.is_staff) return false;
      if (role.code === 'admin') return true;
      if (!permKey) return true;
      return permissions.includes(permKey);
    },
    [permissions, profile?.is_active, role?.code, role?.is_staff]
  );

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      staffProfile,
      role,
      permissions,
      loading,
      authError,
      isAuthenticated: Boolean(session?.user),
      isAuthorizedStaff: Boolean(profile?.is_active && role?.is_staff),
      isOperationalStaff: Boolean(profile?.is_active && role?.is_staff && role?.code !== 'admin'),
      isCustomer: Boolean(profile?.is_active && role?.code === 'customer'),
      isActiveAccount: Boolean(profile?.is_active),
      isAdmin: Boolean(profile?.is_active && role?.code === 'admin'),
      hasPermission,
      refreshAccess: () => loadUserAccess(session),
      signIn,
      signUp,
      signOut,
      sendPasswordReset,
      updatePassword,
    }),
    [
      session,
      profile,
      staffProfile,
      role,
      permissions,
      loading,
      authError,
      hasPermission,
      loadUserAccess,
      signIn,
      signUp,
      signOut,
      sendPasswordReset,
      updatePassword,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
