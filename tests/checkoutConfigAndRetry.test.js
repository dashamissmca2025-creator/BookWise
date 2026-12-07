import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRazorpayCheckoutOptions,
  detectDevicePlatform,
  isMobileBrowser,
  normalizeIndianContact,
} from '../src/lib/razorpayOptions.js';

test('Device detection accurately separates Android, iOS, and Desktop browsers', () => {
  const androidUa = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36';
  const iosUa = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';
  const desktopUa = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36';

  assert.deepEqual(detectDevicePlatform(androidUa), {
    isMobile: true,
    isAndroid: true,
    isIos: false,
    isDesktop: false,
  });
  assert.deepEqual(detectDevicePlatform(iosUa), {
    isMobile: true,
    isAndroid: false,
    isIos: true,
    isDesktop: false,
  });
  assert.deepEqual(detectDevicePlatform(desktopUa), {
    isMobile: false,
    isAndroid: false,
    isIos: false,
    isDesktop: true,
  });
  assert.equal(isMobileBrowser(androidUa), true);
  assert.equal(isMobileBrowser(desktopUa), false);
});

test('Indian contact normalizer formats 10-digit numbers with +91 for Razorpay UPI Intent', () => {
  assert.equal(normalizeIndianContact('9876543210'), '+919876543210');
  assert.equal(normalizeIndianContact('919876543210'), '+919876543210');
  assert.equal(normalizeIndianContact('09876543210'), '+919876543210');
  assert.equal(normalizeIndianContact('+91 98765 43210'), '+919876543210');
  assert.equal(normalizeIndianContact(''), '');
});

test('UPI selection does not pass invalid payment_methods key or override native Razorpay UPI flows', () => {
  const opts = buildRazorpayCheckoutOptions({
    orderRes: {
      key_id: 'rzp_test_12345',
      mode: 'test',
      amount_paise: 49900,
      currency: 'INR',
      order_id: 'ord-1',
      order_number: 'BW-20261207-TEST01',
      razorpay_order_id: 'order_Test123',
      prefill: { name: 'Reader', email: 'reader@example.com', contact: '9876543210' },
    },
    preferredMethod: 'upi',
    onHandler: () => {},
    onDismiss: () => {},
  });

  assert.equal(opts.currency, 'INR');
  assert.equal(opts.amount, 49900);
  assert.equal(opts.prefill.contact, '+919876543210');
  assert.equal(opts.config, undefined);
  assert.equal(opts.timeout, 600);
  assert.equal(opts.retry.enabled, true);
});

test('Card or Netbanking selection uses valid Razorpay blocks/sequence config while keeping default blocks intact', () => {
  const cardOpts = buildRazorpayCheckoutOptions({
    orderRes: {
      key_id: 'rzp_live_12345',
      mode: 'live',
      amount_paise: 75000,
      currency: 'INR',
      order_id: 'ord-2',
      order_number: 'BW-20261207-TEST02',
      razorpay_order_id: 'order_Live456',
      prefill: { contact: '9876543210' },
    },
    preferredMethod: 'card',
    onHandler: () => {},
    onDismiss: () => {},
  });

  assert.equal(cardOpts.config.display.payment_methods, undefined);
  assert.deepEqual(cardOpts.config.display.blocks.preferred.instruments, [{ method: 'card' }]);
  assert.deepEqual(cardOpts.config.display.sequence, ['block.preferred']);
  assert.equal(cardOpts.config.display.preferences.show_default_blocks, true);
});
