// Pure helper functions for Razorpay Standard Checkout configuration.
// Follows Razorpay Standard Checkout Web Integration:
// - Never passes invalid `config.display.payment_methods` keys
// - Never overrides Razorpay's native UPI Intent (Android mWeb) / Dynamic QR (Desktop) / iOS selection
// - Never introduces deprecated manual UPI Collect VPA overrides

export function detectDevicePlatform(userAgentInput) {
  const ua =
    userAgentInput !== undefined
      ? String(userAgentInput || '')
      : typeof navigator !== 'undefined'
        ? String(navigator.userAgent || '')
        : '';

  const isAndroid = /Android/i.test(ua);
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isMobile = isAndroid || isIos || /webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua);

  return {
    isMobile,
    isAndroid,
    isIos,
    isDesktop: !isMobile,
  };
}

export function isMobileBrowser(userAgentInput) {
  return detectDevicePlatform(userAgentInput).isMobile;
}

export function normalizeIndianContact(phoneInput) {
  const raw = String(phoneInput || '').trim();
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (/^[6-9]\d{9}$/.test(digits)) {
    return `+91${digits}`;
  }
  if (/^91[6-9]\d{9}$/.test(digits)) {
    return `+${digits}`;
  }
  if (/^0[6-9]\d{9}$/.test(digits)) {
    return `+91${digits.slice(1)}`;
  }
  return raw;
}

export function buildRazorpayCheckoutOptions({
  orderRes,
  preferredMethod = 'upi',
  onHandler,
  onDismiss,
}) {
  const prefill = orderRes?.prefill ? { ...orderRes.prefill } : {};
  const normalizedContact = normalizeIndianContact(prefill.contact);
  if (normalizedContact) {
    prefill.contact = normalizedContact;
  }

  // Only pass official `config.display.blocks` when highlighting Card or Net Banking first.
  // For `upi`, leave `config` unset so Razorpay Standard Checkout natively selects UPI Intent
  // on supported Android mobile browsers, Dynamic QR on Desktop, and platform-supported iOS UPI.
  let config;
  if (preferredMethod === 'card' || preferredMethod === 'netbanking') {
    config = {
      display: {
        blocks: {
          preferred: {
            name: preferredMethod === 'card' ? 'Credit & Debit Cards' : 'Net Banking',
            instruments: [{ method: preferredMethod }],
          },
        },
        sequence: ['block.preferred'],
        preferences: {
          show_default_blocks: true,
        },
      },
    };
  }

  return {
    key: orderRes.key_id,
    amount: orderRes.amount_paise,
    currency: orderRes.currency || 'INR',
    name: 'BookWise',
    description: `Order ${orderRes.order_number}`,
    order_id: orderRes.razorpay_order_id,
    prefill,
    notes: {
      order_id: orderRes.order_id,
      order_number: orderRes.order_number,
    },
    timeout: 600,
    retry: { enabled: true, max_count: 2 },
    ...(config ? { config } : {}),
    theme: { color: '#24382D' },
    handler: onHandler,
    modal: {
      confirm_close: true,
      ondismiss: onDismiss,
    },
  };
}
