import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRazorpayCheckoutOptions, isMobileBrowser } from '../src/lib/razorpayOptions.js';

test('Desktop Live Mode prioritizes QR UPI flow without deprecated Collect', () => {
  const desktopUa = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0';
  assert.equal(isMobileBrowser(desktopUa), false);

  const opts = buildRazorpayCheckoutOptions({
    orderRes: {
      key_id: 'rzp_live_12345',
      mode: 'live',
      amount_paise: 49900,
      currency: 'INR',
      order_id: 'ord-1',
      order_number: 'BW-20261207-TEST01',
      razorpay_order_id: 'order_Live123',
      prefill: { name: 'Reader', email: 'reader@example.com', contact: '9999999999' },
    },
    preferredMethod: 'upi',
    userAgent: desktopUa,
    onHandler: () => {},
    onDismiss: () => {},
  });

  assert.equal(opts.currency, 'INR');
  assert.equal(opts.amount, 49900);
  assert.deepEqual(opts.config.display.payment_methods.upi.flows, ['qr']);
  assert.equal(opts.config.display.payment_methods.upi.apps, undefined);
  assert.equal(opts.timeout, 600);
  assert.equal(opts.retry.enabled, true);
});

test('Mobile Live Mode prioritizes UPI Intent apps cleanly', () => {
  const mobileUa = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile Safari/537.36';
  assert.equal(isMobileBrowser(mobileUa), true);

  const opts = buildRazorpayCheckoutOptions({
    orderRes: {
      key_id: 'rzp_live_12345',
      mode: 'live',
      amount_paise: 75000,
      currency: 'INR',
      order_id: 'ord-2',
      order_number: 'BW-20261207-TEST02',
      razorpay_order_id: 'order_Live456',
    },
    preferredMethod: 'upi',
    userAgent: mobileUa,
    onHandler: () => {},
    onDismiss: () => {},
  });

  assert.deepEqual(opts.config.display.payment_methods.upi.flows, ['intent', 'qr']);
  assert.deepEqual(opts.config.display.payment_methods.upi.apps, ['google_pay', 'phonepe', 'paytm']);
});

test('Test Mode includes collect flow so testers can enter success@razorpay', () => {
  const desktopUa = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0';
  const opts = buildRazorpayCheckoutOptions({
    orderRes: {
      key_id: 'rzp_test_12345',
      mode: 'test',
      amount_paise: 50000,
      currency: 'INR',
      order_id: 'ord-3',
      order_number: 'BW-20261207-TEST03',
      razorpay_order_id: 'order_Test789',
    },
    preferredMethod: 'upi',
    userAgent: desktopUa,
    onHandler: () => {},
    onDismiss: () => {},
  });

  assert.deepEqual(opts.config.display.payment_methods.upi.flows, ['collect', 'qr']);
});
