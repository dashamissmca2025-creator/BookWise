import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hasRecoveryAmrMethod,
  isResetPasswordPath,
  normalizePasswordUpdateError,
  parseRecoveryUrlState,
  resolveForgotPasswordPath,
  resolvePortalLoginPath,
  resolveResetPasswordPath,
  validatePasswordResetInput,
} from '../src/lib/authRecovery.js';

function makeFakeJwt(payloadObj) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  return `${header}.${payload}.sig`;
}

test('Route helpers map customer, admin, and staff auth routes cleanly', () => {
  assert.equal(isResetPasswordPath('/reset-password'), true);
  assert.equal(isResetPasswordPath('/admin/reset-password/'), true);
  assert.equal(isResetPasswordPath('/staff/reset-password'), true);
  assert.equal(isResetPasswordPath('/account'), false);

  assert.equal(resolveResetPasswordPath('/admin/login'), '/admin/reset-password');
  assert.equal(resolveResetPasswordPath('/staff'), '/staff/reset-password');
  assert.equal(resolveResetPasswordPath('/'), '/reset-password');

  assert.equal(resolvePortalLoginPath('/admin/reset-password'), '/admin/login');
  assert.equal(resolvePortalLoginPath('/staff/reset-password'), '/staff/login');
  assert.equal(resolvePortalLoginPath('/reset-password'), '/login');

  assert.equal(resolveForgotPasswordPath('/admin/reset-password'), '/admin/forgot-password');
  assert.equal(resolveForgotPasswordPath('/staff/reset-password'), '/staff/forgot-password');
  assert.equal(resolveForgotPasswordPath('/reset-password'), '/forgot-password');
});

test('parseRecoveryUrlState detects token_hash, implicit hash recovery, PKCE code, and expired errors', () => {
  const implicit = parseRecoveryUrlState('', '#access_token=abc&type=recovery');
  assert.equal(implicit.hasImplicitRecovery, true);
  assert.equal(implicit.hasRecoveryParams, true);
  assert.equal(implicit.urlError, '');

  const otpHash = parseRecoveryUrlState('?token_hash=xyz123&type=recovery', '');
  assert.equal(otpHash.hasRecoveryTokenHash, true);
  assert.equal(otpHash.tokenHash, 'xyz123');
  assert.equal(otpHash.hasRecoveryParams, true);

  const pkce = parseRecoveryUrlState('?code=pkce-code-1', '');
  assert.equal(pkce.hasPkceCode, true);
  assert.equal(pkce.code, 'pkce-code-1');

  const expired = parseRecoveryUrlState('', '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired');
  assert.match(expired.urlError, /expired/i);
  assert.equal(expired.urlErrorCode, 'otp_expired');
});

test('hasRecoveryAmrMethod identifies recovery sessions vs normal password login sessions', () => {
  const recoverySession = {
    access_token: makeFakeJwt({ sub: 'u1', amr: [{ method: 'recovery', timestamp: 1700000000 }] }),
    user: { id: 'u1' },
  };
  const passwordSession = {
    access_token: makeFakeJwt({ sub: 'u1', amr: [{ method: 'password', timestamp: 1700000000 }] }),
    user: { id: 'u1' },
  };

  assert.equal(hasRecoveryAmrMethod(recoverySession), true);
  assert.equal(hasRecoveryAmrMethod(passwordSession), false);
  assert.equal(hasRecoveryAmrMethod(null), false);
});

test('validatePasswordResetInput enforces policy and confirmation matching', () => {
  assert.equal(validatePasswordResetInput('1234567', '1234567').valid, false);
  assert.equal(validatePasswordResetInput('        ', '        ').valid, false);
  assert.equal(validatePasswordResetInput('BookWise2026!', 'BookWise2026?').error, 'New password and confirmation do not match.');
  assert.equal(validatePasswordResetInput('BookWise2026!', 'BookWise2026!').valid, true);
});

test('normalizePasswordUpdateError maps Supabase errors cleanly', () => {
  assert.match(normalizePasswordUpdateError({ message: 'New password should be different from the old password.' }), /different/i);
  assert.match(normalizePasswordUpdateError({ message: 'Auth session missing!' }), /expired or is invalid/i);
});
