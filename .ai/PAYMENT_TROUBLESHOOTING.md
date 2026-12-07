# PAYMENT_TROUBLESHOOTING.md — Known Payment & Auth Errors Reference

> **Last Updated:** 2026-12-07

---

## 1. "Invalid UPI ID" When Scanning QR Code in Razorpay Test Mode
- **Cause:** Razorpay Test Mode (`rzp_test_...`) generates sandbox QR codes/VPAs that are **not registered on live NPCI banking rails**. Scanning a Test Mode QR code with a real UPI app (GPay, PhonePe, Paytm, BHIM) fails with `"Invalid UPI ID"`.
- **Solution:**
  - In **Test Mode**, test UPI by typing `success@razorpay` (success) or `failure@razorpay` (failure) in Razorpay Checkout, or test Cards / NetBanking test instruments.
  - Real UPI app scans and mobile UPI Intent app redirects work when **Live Mode** (`rzp_live_...`) keys and KYC are active.

---

## 2. "Checkout was closed before payment completed... You can safely retry payment below."
- **Cause:** Triggered when `modal.ondismiss` fires (customer closes Razorpay modal before paying, or navigates back from a failed Test Mode QR attempt). Previously, retrying via `retry_order_id` did not re-reserve released stock or force a fresh Razorpay attempt if an earlier attempt had not expired.
- **Fix Applied (`phase5_payment_retry_fixes.sql` + `create-razorpay-order`):** Retry now verifies prior Razorpay orders for delayed capture, re-reserves released inventory via `prepare_order_for_payment_retry`, marks old open attempts `'expired'`, and issues a fresh Razorpay Order (`force_new_attempt: true`).

---

## 3. `/auth/v1/token?grant_type=password` Returns HTTP `400 Bad Request`
- **Cause:** Standard Supabase Auth HTTP 400 response when:
  - Wrong email or password is entered (`Invalid login credentials`),
  - User registered while Email Confirmation is enabled in Supabase and has not clicked the confirmation email (`Email not confirmed`), or
  - Blank/malformed email or double-clicked login submission.
- **Fix Applied:** Added client-side email/password validation + duplicate-submit guard (`if (submitting) return`) in `LoginPage.jsx`, `CustomerLoginPage`, `StaffLoginPage`, and user-friendly error mapping in `AuthContext.jsx` + `.catch()` on `getSession()` calls.

---

## 4. `Tracking Prevention blocked access to storage for <URL>` (Browser Console)
- **Cause:** Built-in **Microsoft Edge Tracking Prevention** blocking third-party `localStorage`/cookie access inside embedded cross-origin iframes (such as `https://checkout.razorpay.com`).
- **Handling:** Do **not** weaken privacy headers or security protections. BookWise stores guest cart defensively inside `try/catch` (`CartContext.jsx`) and keeps Razorpay session state server-side in Supabase `payment_attempts`.

---

## 5. `Images loaded lazily and replaced with placeholders. Load events are deferred.`
- **Cause:** Standard Chromium/Edge browser diagnostic message for `<img loading="lazy">` offscreen images. Not an error; no fix needed.
