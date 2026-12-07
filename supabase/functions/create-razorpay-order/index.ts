// BookWise Edge Function: Create Trusted Internal Order + Razorpay Order
import {
  corsHeaders,
  getRazorpayCredentials,
  getServiceAdminClient,
  jsonResponse,
  razorpayFetch,
  ResponseError,
  verifyCallerUser,
} from '../_shared/common.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const adminClient = getServiceAdminClient();
    const { user, profile } = await verifyCallerUser(req, adminClient);
    const { keyId } = getRazorpayCredentials();

    const { data: paySettings } = await adminClient
      .from('payment_settings')
      .select('razorpay_enabled, razorpay_mode, reservation_timeout_minutes')
      .eq('id', 1)
      .maybeSingle();

    if (paySettings && paySettings.razorpay_enabled === false) {
      return jsonResponse(
        { error: 'Online payments via Razorpay are currently disabled in Admin Payment Settings.' },
        400
      );
    }

    if (!keyId) {
      return jsonResponse(
        { error: 'Razorpay credentials are not configured yet on the backend.' },
        503
      );
    }

    const body = await req.json();
    const retryOrderId = body?.retry_order_id ? String(body.retry_order_id).trim() : null;
    const idempotencyKey = body?.idempotency_key ? String(body.idempotency_key).trim() : null;

    let orderRow: Record<string, unknown> | null = null;

    if (retryOrderId) {
      const { data: existingOrder, error: exErr } = await adminClient
        .from('orders')
        .select('*')
        .eq('id', retryOrderId)
        .eq('customer_id', user.id)
        .single();

      if (exErr || !existingOrder) {
        return jsonResponse({ error: 'Order not found for retry.' }, 404);
      }
      if (existingOrder.payment_status === 'paid') {
        return jsonResponse({ error: 'This order has already been paid.' }, 400);
      }
      if (existingOrder.order_status === 'cancelled') {
        return jsonResponse({ error: 'Cancelled orders cannot be paid.' }, 400);
      }
      orderRow = existingOrder;
    } else {
      const { data: reservedOrder, error: resErr } = await adminClient.rpc(
        'reserve_order_for_online_checkout',
        {
          p_customer_id: user.id,
          p_address_id: body?.address_id,
          p_shipping_method_id: body?.shipping_method_id || null,
          p_payment_method: body?.payment_method || 'upi',
          p_coupon_code: body?.coupon_code || null,
          p_customer_notes: body?.customer_notes || null,
          p_idempotency_key: idempotencyKey,
          p_customer_gstin: body?.customer_gstin || null,
          p_reservation_minutes: paySettings?.reservation_timeout_minutes ?? 30,
        }
      );

      if (resErr || !reservedOrder) {
        return jsonResponse({ error: resErr?.message || 'Unable to prepare order for payment.' }, 400);
      }
      orderRow = reservedOrder as Record<string, unknown>;
    }

    if (orderRow.payment_status === 'paid') {
      return jsonResponse({
        already_paid: true,
        order_id: orderRow.id,
        order_number: orderRow.order_number,
      });
    }

    const amountPaise = Math.round(Number(orderRow.grand_total || 0) * 100);
    if (amountPaise <= 0) {
      return jsonResponse({ error: 'Payable order amount must be greater than ₹0.00.' }, 400);
    }

    // Reuse active open payment attempt if one already exists for this order & same amount
    const { data: activeAttempt } = await adminClient
      .from('payment_attempts')
      .select('*')
      .eq('order_id', orderRow.id)
      .in('status', ['created', 'pending'])
      .eq('amount_paise', amountPaise)
      .order('attempt_number', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (activeAttempt?.razorpay_order_id) {
      return jsonResponse({
        order_id: orderRow.id,
        order_number: orderRow.order_number,
        attempt_id: activeAttempt.id,
        razorpay_order_id: activeAttempt.razorpay_order_id,
        amount_paise: amountPaise,
        amount: orderRow.grand_total,
        currency: 'INR',
        key_id: keyId,
        mode: paySettings?.razorpay_mode || (keyId.startsWith('rzp_live_') ? 'live' : 'test'),
        prefill: {
          name: orderRow.customer_name_snapshot || profile.full_name || '',
          email: orderRow.customer_email_snapshot || profile.email || '',
          contact: orderRow.customer_phone_snapshot || profile.phone || '',
        },
      });
    }

    // Create new Razorpay Order on trusted backend
    const { count: prevAttempts } = await adminClient
      .from('payment_attempts')
      .select('id', { count: 'exact', head: true })
      .eq('order_id', orderRow.id);

    const attemptNum = (prevAttempts || 0) + 1;

    const rzpOrder = await razorpayFetch('/orders', {
      method: 'POST',
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: `${String(orderRow.order_number)}-${attemptNum}`.slice(0, 40),
        notes: {
          bookwise_order_id: String(orderRow.id),
          order_number: String(orderRow.order_number),
          customer_id: user.id,
        },
      }),
    });

    const rzpOrderId = String(rzpOrder.id || '');
    if (!rzpOrderId) {
      return jsonResponse({ error: 'Razorpay did not return an order ID.' }, 502);
    }

    const { data: attemptRow, error: attErr } = await adminClient
      .from('payment_attempts')
      .insert({
        order_id: orderRow.id,
        customer_id: user.id,
        attempt_number: attemptNum,
        gateway: 'razorpay',
        razorpay_order_id: rzpOrderId,
        amount: Number((amountPaise / 100).toFixed(2)),
        amount_paise: amountPaise,
        currency: 'INR',
        status: 'created',
        idempotency_key: idempotencyKey ? `${idempotencyKey}-a${attemptNum}` : null,
      })
      .select()
      .single();

    if (attErr) {
      return jsonResponse({ error: `Failed to record payment attempt: ${attErr.message}` }, 500);
    }

    await adminClient
      .from('orders')
      .update({ razorpay_order_id: rzpOrderId, payment_status: 'created' })
      .eq('id', orderRow.id);

    return jsonResponse({
      order_id: orderRow.id,
      order_number: orderRow.order_number,
      attempt_id: attemptRow.id,
      razorpay_order_id: rzpOrderId,
      amount_paise: amountPaise,
      amount: orderRow.grand_total,
      currency: 'INR',
      key_id: keyId,
      mode: paySettings?.razorpay_mode || (keyId.startsWith('rzp_live_') ? 'live' : 'test'),
      prefill: {
        name: orderRow.customer_name_snapshot || profile.full_name || '',
        email: orderRow.customer_email_snapshot || profile.email || '',
        contact: orderRow.customer_phone_snapshot || profile.phone || '',
      },
    });
  } catch (err) {
    if (err instanceof ResponseError) {
      return jsonResponse({ error: err.message }, err.status);
    }
    return jsonResponse({ error: err instanceof Error ? err.message : 'Unexpected checkout error.' }, 500);
  }
});
