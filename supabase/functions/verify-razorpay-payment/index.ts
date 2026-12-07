// BookWise Edge Function: Trusted Server-Side Razorpay Payment Verification
import {
  corsHeaders,
  dispatchTransactionalEmail,
  getRazorpayCredentials,
  getServiceAdminClient,
  hmacSha256Hex,
  jsonResponse,
  maskPaymentMethodDetails,
  razorpayFetch,
  ResponseError,
  timingSafeEqualHex,
  verifyCallerUser,
} from '../_shared/common.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const adminClient = getServiceAdminClient();
    const { user } = await verifyCallerUser(req, adminClient);
    const { keySecret } = getRazorpayCredentials();

    if (!keySecret) {
      return jsonResponse({ error: 'RAZORPAY_KEY_SECRET is not configured on backend.' }, 503);
    }

    const body = await req.json();
    const action = body?.action || 'verify_payment';
    const orderId = String(body?.order_id || '').trim();

    if (!orderId) {
      return jsonResponse({ error: 'order_id is required.' }, 400);
    }

    // Verify customer ownership of the internal BookWise order
    const { data: orderRow, error: ordErr } = await adminClient
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .eq('customer_id', user.id)
      .single();

    if (ordErr || !orderRow) {
      return jsonResponse({ error: 'Order not found for your account.' }, 404);
    }

    // Handle explicit customer checkout cancellation, expiry, or Razorpay failure modal event
    if (action === 'mark_failed' || action === 'mark_cancelled' || action === 'mark_expired') {
      const rzpOrderId = body?.razorpay_order_id ? String(body.razorpay_order_id).trim() : null;
      const statusMap: Record<string, string> = {
        mark_cancelled: 'cancelled',
        mark_expired: 'expired',
        mark_failed: 'failed',
      };
      const targetStatus = statusMap[action] || 'failed';
      const defaultMsg =
        action === 'mark_cancelled'
          ? 'Payment cancelled before completion.'
          : action === 'mark_expired'
            ? 'Payment session expired before confirmation.'
            : 'Payment failed.';
      const failureCode = body?.code ? String(body.code) : targetStatus.toUpperCase();
      const failureDesc = body?.description ? String(body.description) : defaultMsg;

      if (rzpOrderId) {
        await adminClient
          .from('payment_attempts')
          .update({
            status: targetStatus,
            failure_code: failureCode,
            failure_description: failureDesc,
          })
          .eq('order_id', orderId)
          .eq('razorpay_order_id', rzpOrderId)
          .neq('status', 'paid');
      }

      if (orderRow.payment_status !== 'paid') {
        await adminClient.rpc('release_order_stock_reservation', {
          p_order_id: orderId,
          p_new_payment_status: targetStatus,
          p_note: failureDesc,
        });
      }

      return jsonResponse({
        recorded: true,
        order_id: orderId,
        payment_status: targetStatus,
      });
    }

    const razorpayOrderId = String(body?.razorpay_order_id || '').trim();
    const razorpayPaymentId = String(body?.razorpay_payment_id || '').trim();
    const razorpaySignature = String(body?.razorpay_signature || '').trim();

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return jsonResponse(
        { error: 'razorpay_order_id, razorpay_payment_id, and razorpay_signature are required.' },
        400
      );
    }

    // Verify attempt association
    const { data: attemptRow } = await adminClient
      .from('payment_attempts')
      .select('*')
      .eq('order_id', orderId)
      .eq('razorpay_order_id', razorpayOrderId)
      .maybeSingle();

    if (!attemptRow && orderRow.razorpay_order_id !== razorpayOrderId) {
      return jsonResponse({ error: 'Razorpay order ID does not match this BookWise order.' }, 400);
    }

    // 1. Cryptographic HMAC-SHA256 signature verification
    const expectedSignature = await hmacSha256Hex(
      keySecret,
      `${razorpayOrderId}|${razorpayPaymentId}`
    );

    if (!timingSafeEqualHex(expectedSignature, razorpaySignature)) {
      return jsonResponse({ error: 'Payment signature verification failed.' }, 400);
    }

    // 2. Fetch authoritative payment state directly from Razorpay API
    let rzpPayment = await razorpayFetch(`/payments/${encodeURIComponent(razorpayPaymentId)}`, {
      method: 'GET',
    });

    if (String(rzpPayment.order_id || '') !== razorpayOrderId) {
      return jsonResponse({ error: 'Razorpay payment does not belong to the expected Razorpay order.' }, 400);
    }

    const expectedPaise = Math.round(Number(orderRow.grand_total || 0) * 100);
    if (Number(rzpPayment.amount) !== expectedPaise) {
      return jsonResponse(
        { error: `Payment amount mismatch (expected ${expectedPaise} paise, got ${rzpPayment.amount} paise).` },
        400
      );
    }

    if (String(rzpPayment.currency || '').toUpperCase() !== 'INR') {
      return jsonResponse({ error: `Invalid payment currency: ${rzpPayment.currency}` }, 400);
    }

    // Handle authorized-but-not-captured payments cleanly
    if (rzpPayment.status === 'authorized') {
      rzpPayment = await razorpayFetch(`/payments/${encodeURIComponent(razorpayPaymentId)}/capture`, {
        method: 'POST',
        body: JSON.stringify({ amount: expectedPaise, currency: 'INR' }),
      });
    }

    if (rzpPayment.status !== 'captured') {
      const pendingStatus = rzpPayment.status === 'created' ? 'pending' : 'failed';
      await adminClient
        .from('orders')
        .update({ payment_status: pendingStatus })
        .eq('id', orderId)
        .neq('payment_status', 'paid');
      return jsonResponse(
        {
          verified: false,
          status: rzpPayment.status,
          error: `Payment is currently "${rzpPayment.status}" and has not been captured yet.`,
        },
        409
      );
    }

    // 3. Atomic DB transaction: confirm order, commit stock once, issue invoice, clear cart
    const methodDetails = maskPaymentMethodDetails(rzpPayment);
    const { data: txResult, error: txErr } = await adminClient.rpc('confirm_razorpay_payment_tx', {
      p_order_id: orderId,
      p_razorpay_order_id: razorpayOrderId,
      p_razorpay_payment_id: razorpayPaymentId,
      p_method: String(rzpPayment.method || 'other'),
      p_method_details: methodDetails,
      p_amount_paise: Number(rzpPayment.amount),
      p_currency: String(rzpPayment.currency || 'INR'),
      p_verified_via: 'callback_and_api',
    });

    if (txErr) {
      return jsonResponse({ error: txErr.message }, 400);
    }

    await dispatchTransactionalEmail(adminClient, {
      idempotencyKey: `order_confirmed_${orderId}`,
      recipientEmail: orderRow.customer_email_snapshot,
      templateKey: 'order_payment_confirmation',
      subject: `BookWise Order Confirmed — ${orderRow.order_number}`,
      htmlBody: `<p>Thank you for your order <strong>${orderRow.order_number}</strong>.</p><p>Payment Reference: ${razorpayPaymentId}<br/>Total Paid: ₹${Number(orderRow.grand_total).toFixed(2)}</p>`,
      entityType: 'order',
      entityId: orderId,
      metadata: { invoice_number: (txResult as Record<string, unknown>)?.invoice_number },
    });

    return jsonResponse({
      verified: true,
      ...(txResult as Record<string, unknown>),
    });
  } catch (err) {
    if (err instanceof ResponseError) {
      return jsonResponse({ error: err.message }, err.status);
    }
    return jsonResponse({ error: err instanceof Error ? err.message : 'Verification failed.' }, 500);
  }
});
