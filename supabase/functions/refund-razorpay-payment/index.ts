// BookWise Edge Function: Admin-Authorized Razorpay Refund Processing
import {
  corsHeaders,
  dispatchTransactionalEmail,
  getServiceAdminClient,
  jsonResponse,
  razorpayFetch,
  requireAdminCaller,
  ResponseError,
} from '../_shared/common.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const adminClient = getServiceAdminClient();
    const { profile } = await requireAdminCaller(req, adminClient);

    const body = await req.json();
    const paymentId = String(body?.payment_id || '').trim();
    const reason = String(body?.reason || '').trim();
    const idempotencyKey = body?.idempotency_key ? String(body.idempotency_key).trim() : null;

    if (!paymentId || !reason) {
      return jsonResponse({ error: 'payment_id and refund reason are required.' }, 400);
    }

    if (idempotencyKey) {
      const { data: existingRef } = await adminClient
        .from('payment_refunds')
        .select('*')
        .eq('idempotency_key', idempotencyKey)
        .maybeSingle();
      if (existingRef) {
        return jsonResponse({ refund: existingRef, deduplicated: true });
      }
    }

    const { data: paymentRow, error: payErr } = await adminClient
      .from('payments')
      .select('*, order:orders(*)')
      .eq('id', paymentId)
      .single();

    if (payErr || !paymentRow) {
      return jsonResponse({ error: 'Payment record not found.' }, 404);
    }

    if (paymentRow.gateway !== 'razorpay' || !paymentRow.razorpay_payment_id) {
      return jsonResponse({ error: 'Only verified Razorpay payments can be refunded via Razorpay API.' }, 400);
    }

    if (!['paid', 'partially_refunded'].includes(paymentRow.status)) {
      return jsonResponse({ error: `Cannot refund payment in status "${paymentRow.status}".` }, 400);
    }

    const { data: existingRefunds } = await adminClient
      .from('payment_refunds')
      .select('amount_paise, status')
      .eq('payment_id', paymentId)
      .in('status', ['pending', 'processed']);

    const alreadyRefundedPaise = (existingRefunds || []).reduce(
      (sum, r) => sum + Number(r.amount_paise || 0),
      0
    );
    const remainingPaise = Number(paymentRow.amount_paise) - alreadyRefundedPaise;
    if (remainingPaise <= 0) {
      return jsonResponse({ error: 'This payment has already been fully refunded.' }, 400);
    }

    const requestedPaise =
      body?.amount_rupees !== undefined && body?.amount_rupees !== null && body?.amount_rupees !== ''
        ? Math.round(Number(body.amount_rupees) * 100)
        : remainingPaise;

    if (!Number.isFinite(requestedPaise) || requestedPaise <= 0 || requestedPaise > remainingPaise) {
      return jsonResponse(
        {
          error: `Invalid refund amount. Maximum refundable balance is ₹${(remainingPaise / 100).toFixed(2)}.`,
        },
        400
      );
    }

    const refundType = requestedPaise === Number(paymentRow.amount_paise) ? 'full' : 'partial';

    const rzpRefund = await razorpayFetch(
      `/payments/${encodeURIComponent(paymentRow.razorpay_payment_id)}/refund`,
      {
        method: 'POST',
        body: JSON.stringify({
          amount: requestedPaise,
          speed: 'normal',
          notes: {
            bookwise_order_id: paymentRow.order_id,
            reason: reason.slice(0, 250),
            initiated_by: profile.email,
          },
        }),
      }
    );

    const refStatus = rzpRefund.status === 'processed' ? 'processed' : 'pending';
    const refAmount = Number((requestedPaise / 100).toFixed(2));

    const { data: savedRefund, error: saveErr } = await adminClient
      .from('payment_refunds')
      .insert({
        payment_id: paymentRow.id,
        order_id: paymentRow.order_id,
        razorpay_refund_id: String(rzpRefund.id || ''),
        amount: refAmount,
        amount_paise: requestedPaise,
        currency: 'INR',
        reason,
        refund_type: refundType,
        status: refStatus,
        idempotency_key: idempotencyKey,
        initiated_by: profile.id,
        gateway_payload: rzpRefund,
        processed_at: refStatus === 'processed' ? new Date().toISOString() : null,
      })
      .select()
      .single();

    if (saveErr) {
      return jsonResponse({ error: `Razorpay refund initiated, but DB record failed: ${saveErr.message}` }, 500);
    }

    const newTotalRefundedPaise = alreadyRefundedPaise + requestedPaise;
    const nextStatus = newTotalRefundedPaise >= Number(paymentRow.amount_paise) ? 'refunded' : 'partially_refunded';

    await adminClient
      .from('payments')
      .update({
        refunded_amount: Number((newTotalRefundedPaise / 100).toFixed(2)),
        status: nextStatus,
      })
      .eq('id', paymentRow.id);

    await adminClient
      .from('orders')
      .update({
        payment_status: nextStatus,
        order_status:
          nextStatus === 'refunded' && paymentRow.order?.order_status === 'returned'
            ? 'refunded'
            : paymentRow.order?.order_status,
      })
      .eq('id', paymentRow.order_id);

    if (refStatus === 'processed') {
      await adminClient.rpc('issue_credit_note_for_refund', { p_refund_id: savedRefund.id });
    }

    await adminClient.from('activity_logs').insert({
      actor_id: profile.id,
      actor_email_snapshot: profile.email,
      actor_role_snapshot: 'admin',
      action: 'payment.refund_initiated',
      entity_type: 'payment',
      entity_id: paymentRow.id,
      summary: `Initiated ${refundType} refund of ₹${refAmount.toFixed(2)} for order ${paymentRow.order?.order_number || paymentRow.order_id}`,
      metadata: { razorpay_refund_id: rzpRefund.id, reason, status: refStatus },
    });

    if (paymentRow.order?.customer_email_snapshot) {
      await dispatchTransactionalEmail(adminClient, {
        idempotencyKey: `refund_initiated_${savedRefund.id}`,
        recipientEmail: paymentRow.order.customer_email_snapshot,
        templateKey: 'refund_update',
        subject: `Refund Update — ${paymentRow.order.order_number}`,
        htmlBody: `<p>A ${refundType} refund of ₹${refAmount.toFixed(2)} has been initiated for order <strong>${paymentRow.order.order_number}</strong> (Status: ${refStatus}).</p>`,
        entityType: 'order',
        entityId: paymentRow.order_id,
      });
    }

    return jsonResponse({ refund: savedRefund, payment_status: nextStatus });
  } catch (err) {
    if (err instanceof ResponseError) {
      return jsonResponse({ error: err.message }, err.status);
    }
    return jsonResponse({ error: err instanceof Error ? err.message : 'Refund failed.' }, 500);
  }
});
