// Pure helper functions for Razorpay Standard Checkout configuration (UPI Intent on mobile vs QR on desktop)

export function isMobileBrowser(userAgentInput) {
  const ua =
    userAgentInput !== undefined
      ? String(userAgentInput || '')
      : typeof navigator !== 'undefined'
        ? String(navigator.userAgent || '')
        : '';
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
}

export function buildRazorpayCheckoutOptions({
  orderRes,
  preferredMethod = 'upi',
  userAgent,
  onHandler,
  onDismiss,
}) {
  const mobile = isMobileBrowser(userAgent);
  const isTestMode = orderRes?.mode === 'test' || String(orderRes?.key_id || '').startsWith('rzp_test_');

  // Official Razorpay Standard Checkout display config:
  // - Live Mode: Mobile Web prioritizes UPI Intent (GPay/PhonePe/Paytm) with QR fallback;
  //   Desktop Web uses Dynamic QR (excluding deprecated general UPI Collect).
  // - Test Mode: Includes 'collect' flow alongside 'intent'/'qr' so Razorpay's sandbox UI
  //   displays the input field for Test VPAs (`success@razorpay` / `failure@razorpay`).
  const upiFlows = isTestMode
    ? mobile
      ? ['intent', 'collect', 'qr']
      : ['collect', 'qr']
    : mobile
      ? ['intent', 'qr']
      : ['qr'];

  const displayConfig = {
    display: {
      payment_methods: {
        upi: {
          flows: upiFlows,
          ...(mobile ? { apps: ['google_pay', 'phonepe', 'paytm'] } : {}),
        },
      },
      sequence:
        preferredMethod === 'card'
          ? ['card', 'upi', 'netbanking']
          : preferredMethod === 'netbanking'
            ? ['netbanking', 'upi', 'card']
            : ['upi', 'card', 'netbanking'],
      preferences: {
        show_default_blocks: true,
      },
    },
  };

  return {
    key: orderRes.key_id,
    amount: orderRes.amount_paise,
    currency: orderRes.currency || 'INR',
    name: 'BookWise',
    description: `Order ${orderRes.order_number}`,
    order_id: orderRes.razorpay_order_id,
    prefill: orderRes.prefill || {},
    notes: {
      order_id: orderRes.order_id,
      order_number: orderRes.order_number,
    },
    timeout: 600,
    retry: { enabled: true, max_count: 2 },
    config: displayConfig,
    theme: { color: '#24382D' },
    handler: onHandler,
    modal: {
      confirm_close: true,
      ondismiss: onDismiss,
    },
  };
}
