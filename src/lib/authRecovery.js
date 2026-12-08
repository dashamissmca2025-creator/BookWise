// Pure helpers for Supabase Password Recovery URL parsing, JWT recovery AMR detection,
// password policy validation, and portal route resolution.

const RESET_ROUTES = new Set(['/reset-password', '/admin/reset-password', '/staff/reset-password']);

export function isResetPasswordPath(pathname = '') {
  return RESET_ROUTES.has(String(pathname || '').replace(/\/+$/, '') || '/');
}

export function resolveResetPasswordPath(pathname = '') {
  const clean = String(pathname || '');
  if (clean.startsWith('/admin')) return '/admin/reset-password';
  if (clean.startsWith('/staff')) return '/staff/reset-password';
  return '/reset-password';
}

export function resolvePortalLoginPath(pathname = '') {
  const clean = String(pathname || '');
  if (clean.startsWith('/admin')) return '/admin/login';
  if (clean.startsWith('/staff')) return '/staff/login';
  return '/login';
}

export function resolveForgotPasswordPath(pathname = '') {
  const clean = String(pathname || '');
  if (clean.startsWith('/admin')) return '/admin/forgot-password';
  if (clean.startsWith('/staff')) return '/staff/forgot-password';
  return '/forgot-password';
}

export function parseRecoveryUrlState(search = '', hash = '') {
  const searchParams = new URLSearchParams(String(search || '').replace(/^\?/, ''));
  const hashParams = new URLSearchParams(String(hash || '').replace(/^#/, ''));

  const errorCode = searchParams.get('error_code') || hashParams.get('error_code') || '';
  const error = searchParams.get('error') || hashParams.get('error') || '';
  const errorDescription =
    searchParams.get('error_description') || hashParams.get('error_description') || '';

  const tokenHash = searchParams.get('token_hash') || hashParams.get('token_hash') || '';
  const queryType = searchParams.get('type') || '';
  const hashType = hashParams.get('type') || '';
  const code = searchParams.get('code') || '';
  const hashAccessToken = hashParams.get('access_token') || '';

  const hasRecoveryTokenHash = Boolean(tokenHash && (queryType === 'recovery' || hashType === 'recovery'));
  const hasImplicitRecovery = Boolean(hashAccessToken && hashType === 'recovery');
  const hasPkceCode = Boolean(code);
  const hasRecoveryParams = Boolean(hasRecoveryTokenHash || hasImplicitRecovery);

  let urlError = '';
  if (error || errorCode || errorDescription) {
    const combined = `${errorCode} ${error} ${errorDescription}`.toLowerCase();
    if (combined.includes('otp_expired') || combined.includes('expired')) {
      urlError = 'This password recovery link has expired or has already been used. Please request a new reset link.';
    } else {
      urlError = errorDescription || 'This password recovery link is invalid. Please request a new reset link.';
    }
  }

  return {
    urlError,
    urlErrorCode: errorCode || error,
    hasRecoveryTokenHash,
    tokenHash,
    hasPkceCode,
    code,
    hasImplicitRecovery,
    hasRecoveryParams,
  };
}

function decodeBase64UrlPayload(token) {
  try {
    const parts = String(token || '').split('.');
    if (parts.length < 2 || !parts[1]) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const json =
      typeof atob === 'function'
        ? atob(padded)
        : Buffer.from(padded, 'base64').toString('utf8');
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export function hasRecoveryAmrMethod(session) {
  if (!session) return false;
  const userAmr = session?.user?.amr;
  if (Array.isArray(userAmr) && userAmr.some((entry) => entry?.method === 'recovery')) {
    return true;
  }
  const jwtPayload = decodeBase64UrlPayload(session?.access_token);
  if (
    Array.isArray(jwtPayload?.amr) &&
    jwtPayload.amr.some((entry) => entry?.method === 'recovery')
  ) {
    return true;
  }
  return false;
}

export function validatePasswordResetInput(password, confirmPassword) {
  const pw = String(password || '');
  const confirm = String(confirmPassword || '');

  if (!pw || !pw.trim()) {
    return { valid: false, error: 'Please enter a new password.' };
  }
  if (pw.length < 8) {
    return { valid: false, error: 'Password must be at least 8 characters long.' };
  }
  if (pw.length > 128) {
    return { valid: false, error: 'Password must be 128 characters or fewer.' };
  }
  if (!confirm) {
    return { valid: false, error: 'Please confirm your new password.' };
  }
  if (pw !== confirm) {
    return { valid: false, error: 'New password and confirmation do not match.' };
  }
  return { valid: true, error: '' };
}

export function normalizePasswordUpdateError(err) {
  const raw = String(err?.message || '').trim();
  const lower = raw.toLowerCase();
  if (lower.includes('different from the old password') || lower.includes('same_password')) {
    return 'Your new password must be different from your previous password.';
  }
  if (lower.includes('weak_password') || lower.includes('password should be at least')) {
    return raw;
  }
  if (
    lower.includes('auth session missing') ||
    lower.includes('session_not_found') ||
    lower.includes('expired') ||
    lower.includes('invalid token')
  ) {
    return 'Your password recovery link has expired or is invalid. Please request a new reset link.';
  }
  return raw || 'Unable to update password. Request a fresh recovery link if expired.';
}
