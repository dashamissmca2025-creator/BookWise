// BookWise Edge Function: Idempotent Razorpay Webhook Receiver & Event Processor
import {
  dispatchTransactionalEmail,
  getRazorpayCredentials,
  getServiceAdminClient,
  hmacSha256Hex,
  jsonResponse,
  maskPaymentMethodDetails,
  timingSafeEqualHex,
} from '../_shared/common.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  const adminClient = getServiceAdminClient();
  const { webhookSecret } = getRazorpayCredentials();

  if (!webhookSecret) {
    return jsonResponse({ error: 'RAZORPAY_WEBHOOK_SECRET is not configured.' }, 503);
  }

  // Must read raw request body BEFORE JSON.parse for exact HMAC signature verification
  const rawBody = await req.text();
  const signature = (req.headers.get('x-razorpay-signature') || '').trim();

  if (!signature) {
    return jsonResponse({ error: 'Missing X-Razorpay-Signature header.' }, 400);
  }

  const expectedSig = await hmacSha256Hex(webhookSecret, rawBody);
  const sigValid = timingSafeEqualHex(expectedSig, signature);

  let payload: Record<string, unknown> = {};
  try {
    payload = rawBody ? JSON.parse(rawBody) : {};
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload.' }, 400);
  }

  const eventType = String(payload?.event || 'unknown');
  const payEntity = ((payload?.payload as Record<string, unknown>)?.payment as Record<string, unknown>)
    ?.entity as Record<string, unknown> | undefined;
  const refEntity = ((payload?.payload as Record<string, unknown>)?.refund as Record<string, unknown>)
    ?.entity as Record<string, unknown> | undefined;
  const ordEntity = ((payload?.payload as Record<string, unknown>)?.order as Record<string, unknown>)
    ?.entity as Record<string, unknown> | undefined;

  const rzpOrderId = String(payEntity?.order_id || ordEntity?.id || '');
  const rzpPaymentId = String(payEntity?.id || refEntity?.payment_id || '');
  const rzpRefundId = String(refEntity?.id || '');

  const eventId =
    (req.headers.get('x-razorpay-event-id') || '').trim() ||
    `${eventType}:${rzpPaymentId || rzpOrderId || rzpRefundId}:${String(payload?.created_at || '')}`;

  if (!sigValid) {
    await adminClient.from('webhook_events').upsert(
      {
        provider: 'razorpay',
        event_id: `invalid:${eventId}:${Date.now()}`,
        event_type: eventType,
        signature_valid: false,
        razorpay_order_id: rzpOrderId || null,
        razorpay_payment_id: rzpPaymentId || null,
        razorpay_refund_id: rzpRefundId || null,
        processing_status: 'failed',
        error_message: 'Invalid Razorpay webhook signature.',
        payload,
      },
      { onConflict: 'event_id' }
    );
    return jsonResponse({ error: 'Invalid webhook signature.' }, 400);
  }

  // Record valid webhook event idempotently
  const { data: existingEvent } = await adminClient
    .from('webhook_events')
    .select('id, processing_status, retry_count')
    .eq('event_id', eventId)
    .maybeSingle();

  if (existingEvent && existingEvent.processing_status === 'processed') {
    return jsonResponse({ received: true, status: 'ignored_duplicate', event_id: eventId });
  }

  // Match to internal BookWise order via payment_attempts or orders.razorpay_order_id
  let internalOrder: Record<string, unknown> | null = null;
  if (rzpOrderId) {
    const { data: att } = await adminClient
      .from('payment_attempts')
      .select('order_id')
      .eq('razorpay_order_id', rzpOrderId)
      .maybeSingle();

    const targetOrderId = att?.order_id || null;
    if (targetOrderId) {
      const { data: ord } = await adminClient.from('orders').select('*').eq('id', targetOrderId).maybeSingle();
      internalOrder = ord || null;
    } else {
      const { data: ord } = await adminClient
        .from('orders')
        .select('*')
        .eq('razorpay_order_id', rzpOrderId)
        .maybeSingle();
      internalOrder = ord || null;
    }
  } else if (rzpPaymentId) {
    const { data: payRow } = await adminClient
      .from('payments')
      .select('order_id')
      .eq('razorpay_payment_id', rzpPaymentId)
      .maybeSingle();
    if (payRow?.order_id) {
      const { data: ord } = await adminClient.from('orders').select('*').eq('id', payRow.order_id).maybeSingle();
      internalOrder = ord || null;
    }
  }

  const { data: logRow } = await adminClient
    .from('webhook_events')
    .upsert(
      {
        provider: 'razorpay',
        event_id: eventId,
        event_type: eventType,
        signature_valid: true,
        razorpay_order_id: rzpOrderId || null,
        razorpay_payment_id: rzpPaymentId || null,
        razorpay_refund_id: rzpRefundId || null,
        order_id: internalOrder?.id ? String(internalOrder.id) : null,
        processing_status: 'received',
        retry_count: existingEvent ? Number(existingEvent.retry_count || 0) + 1 : 0,
        error_message: null,
        payload,
      },
      { onConflict: 'event_id' }
    )
    .select()
    .single();

  await adminClient
    .from('payment_settings')
    .update({ webhook_status: 'active', last_webhook_received_at: new Date().toISOString() })
    .eq('id', 1);

  try {
    if (!internalOrder) {
      throw new Error(`No matching internal BookWise order found for Razorpay order "${rzpOrderId}" / payment "${rzpPaymentId}".`);
    }

    const orderId = String(internalOrder.id);

    if (eventType === 'payment.authorized' && payEntity) {
      if (internalOrder.payment_status !== 'paid') {
        await adminClient
          .from('orders')
          .update({
            payment_status: 'authorized',
            razorpay_payment_id: rzpPaymentId,
            payment_authorized_at: new Date().toISOString(),
          })
          .eq('id', orderId);

        await adminClient.from('payments').upsert(
          {
            order_id: orderId,
            customer_id: internalOrder.customer_id,
            gateway: 'razorpay',
            razorpay_order_id: rzpOrderId,
            razorpay_payment_id: rzpPaymentId,
            payment_method: String(payEntity.method || 'other'),
            method_details: maskPaymentMethodDetails(payEntity),
            amount: Number((Number(payEntity.amount || 0) / 100).toFixed(2)),
            amount_paise: Number(payEntity.amount || 0),
            currency: String(payEntity.currency || 'INR'),
            status: 'authorized',
            verified_via: 'webhook',
            authorized_at: new Date().toISOString(),
          },
          { onConflict: 'razorpay_payment_id' }
        );
      }
    } else if ((eventType === 'payment.captured' || eventType === 'order.paid') && payEntity) {
      const { data: txRes, error: txErr } = await adminClient.rpc('confirm_razorpay_payment_tx', {
        p_order_id: orderId,
        p_razorpay_order_id: rzpOrderId,
        p_razorpay_payment_id: rzpPaymentId,
        p_method: String(payEntity.method || 'other'),
        p_method_details: maskPaymentMethodDetails(payEntity),
        p_amount_paise: Number(payEntity.amount || 0),
        p_currency: String(payEntity.currency || 'INR'),
        p_verified_via: 'webhook',
      });
      if (txErr) throw new Error(txErr.message);

      await dispatchTransactionalEmail(adminClient, {
        idempotencyKey: `order_confirmed_${orderId}`,
        recipientEmail: String(internalOrder.customer_email_snapshot || ''),
        templateKey: 'order_payment_confirmation',
        subject: `BookWise Order Confirmed — ${internalOrder.order_number}`,
        htmlBody: `<p>Your order <strong>${internalOrder.order_number}</strong> is confirmed.</p><p>Payment ID: ${rzpPaymentId}</p>`,
        entityType: 'order',
        entityId: orderId,
        metadata: { invoice_number: (txRes as Record<string, unknown>)?.invoice_number },
      });
    } else if (eventType === 'payment.failed' && payEntity) {
      if (internalOrder.payment_status !== 'paid') {
        const failMsg = String(payEntity.error_description || 'Razorpay reported payment failure.');
        await adminClient
          .from('payment_attempts')
          .update({
            status: 'failed',
            failure_code: String(payEntity.error_code || 'PAYMENT_FAILED'),
            failure_description: failMsg,
          })
          .eq('order_id', orderId)
          .eq('razorpay_order_id', rzpOrderId)
          .neq('status', 'paid');

        await adminClient.from('payments').upsert(
          {
            order_id: orderId,
            customer_id: internalOrder.customer_id,
            gateway: 'razorpay',
            razorpay_order_id: rzpOrderId,
            razorpay_payment_id: rzpPaymentId,
            payment_method: String(payEntity.method || 'other'),
            method_details: maskPaymentMethodDetails(payEntity),
            amount: Number((Number(payEntity.amount || 0) / 100).toFixed(2)),
            amount_paise: Number(payEntity.amount || 0),
            currency: String(payEntity.currency || 'INR'),
            status: 'failed',
            verified_via: 'webhook',
            failed_at: new Date().toISOString(),
          },
          { onConflict: 'razorpay_payment_id' }
        );

        await adminClient.rpc('release_order_stock_reservation', {
          p_order_id: orderId,
          p_new_payment_status: 'failed',
          p_note: failMsg,
        });

        await dispatchTransactionalEmail(adminClient, {
          idempotencyKey: `payment_failed_${rzpPaymentId}`,
          recipientEmail: String(internalOrder.customer_email_snapshot || ''),
          templateKey: 'payment_failed',
          subject: `Payment Failed for Order ${internalOrder.order_number}`,
          htmlBody: `<p>Your payment attempt for order <strong>${internalOrder.order_number}</strong> did not succeed (${failMsg}). You can retry payment from My Orders.</p>`,
          entityType: 'order',
          entityId: orderId,
        });
      }
    } else if ((eventType === 'refund.created' || eventType === 'refund.processed' || eventType === 'refund.failed') && refEntity) {
      const refStatus =
        eventType === 'refund.processed' ? 'processed' : eventType === 'refund.failed' ? 'failed' : 'pending';
      const refAmountPaise = Number(refEntity.amount || 0);
      const refAmount = Number((refAmountPaise / 100).toFixed(2));

      const { data: payRow } = await adminClient
        .from('payments')
        .select('*')
        .eq('razorpay_payment_id', rzpPaymentId)
        .single();

      if (payRow) {
        const { data: savedRef } = await adminClient
          .from('payment_refunds')
          .upsert(
            {
              payment_id: payRow.id,
              order_id: payRow.order_id,
              razorpay_refund_id: rzpRefundId,
              amount: refAmount,
              amount_paise: refAmountPaise,
              currency: 'INR',
              reason: String((refEntity.notes as Record<string, string>)?.reason || 'Razorpay refund'),
              refund_type: refAmountPaise >= Number(payRow.amount_paise) ? 'full' : 'partial',
              status: refStatus,
              gateway_payload: refEntity,
              processed_at: refStatus === 'processed' ? new Date().toISOString() : null,
            },
            { onConflict: 'razorpay_refund_id' }
          )
          .select()
          .single();

        if (refStatus === 'processed') {
          const { data: allRefunds } = await adminClient
            .from('payment_refunds')
            .select('amount_paise')
            .eq('payment_id', payRow.id)
            .eq('status', 'processed');
          const totalRefPaise = (allRefunds || []).reduce((s, r) => s + Number(r.amount_paise || 0), 0);
          const nextPayStatus = totalRefPaise >= Number(payRow.amount_paise) ? 'refunded' : 'partially_refunded';

          await adminClient
            .from('payments')
            .update({ refunded_amount: Number((totalRefPaise / 100).toFixed(2)), status: nextPayStatus })
            .eq('id', payRow.id);

          await adminClient
            .from('orders')
            .update({ payment_status: nextPayStatus })
            .eq('id', payRow.order_id);

          if (savedRef?.id) {
            await adminClient.rpc('issue_credit_note_for_refund', { p_refund_id: savedRef.id });
          }

          await dispatchTransactionalEmail(adminClient, {
            idempotencyKey: `refund_processed_${rzpRefundId}`,
            recipientEmail: String(internalOrder.customer_email_snapshot || ''),
            templateKey: 'refund_processed',
            subject: `Refund Processed — ${internalOrder.order_number}`,
            htmlBody: `<p>A refund of ₹${refAmount.toFixed(2)} for order <strong>${internalOrder.order_number}</strong> has been processed (Ref: ${rzpRefundId}).</p>`,
            entityType: 'order',
            entityId: payRow.order_id,
          });
        }
      }
    }

    if (logRow?.id) {
      await adminClient
        .from('webhook_events')
        .update({ processing_status: 'processed', processed_at: new Date().toISOString() })
        .eq('id', logRow.id);
    }

    return jsonResponse({ received: true, status: 'processed', event_id: eventId });
  } catch (err) {
    if (logRow?.id) {
      await adminClient
        .from('webhook_events')
        .update({
          processing_status: 'failed',
          error_message: err instanceof Error ? err.message : 'Webhook processing failed.',
        })
        .eq('id', logRow.id);
    }
    return jsonResponse({ error: err instanceof Error ? err.message : 'Webhook processing error.' }, 500);
  }
});
