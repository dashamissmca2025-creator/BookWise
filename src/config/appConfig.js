// Centralized public URL and endpoint configuration (zero secrets).

function normalizeOrigin(rawUrl) {
  const trimmed = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
  } catch {
    return '';
  }
  return '';
}

export const SUPABASE_PROJECT_URL = normalizeOrigin(import.meta.env.VITE_SUPABASE_URL);

export function getCanonicalAppOrigin() {
  const configured = normalizeOrigin(import.meta.env.VITE_APP_URL);
  if (configured) {
    // In local dev on localhost, keep current local origin so dev auth flows return locally
    if (
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ) {
      return window.location.origin;
    }
    return configured;
  }

  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return '';
}

export function buildAppUrl(path = '/') {
  const origin = getCanonicalAppOrigin();
  const cleanPath = String(path || '/').startsWith('/') ? path : `/${path}`;
  return origin ? `${origin}${cleanPath}` : cleanPath;
}

export function getEdgeFunctionUrl(functionName) {
  if (!SUPABASE_PROJECT_URL) return '';
  return `${SUPABASE_PROJECT_URL}/functions/v1/${String(functionName || '').replace(/^\/+/, '')}`;
}

export function getRazorpayWebhookUrl() {
  return getEdgeFunctionUrl('razorpay-webhook');
}

export function getPublicRazorpayKeyId() {
  return String(import.meta.env.VITE_RAZORPAY_KEY_ID || '').trim();
}
