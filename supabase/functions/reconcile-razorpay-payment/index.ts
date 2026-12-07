// BookWise Edge Function: Razorpay Connection Check & Payment Reconciliation
import {
  corsHeaders,
  getRazorpayCredentials,
  getServiceAdminClient,
  jsonResponse,
  maskPaymentMethodDetails,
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
    const action = String(body?.action || 'verify_connection');

    if (action === 'verify_connection') {
      const { keyId, keySecret, webhookSecret } = getRazorpayCredentials();
      if (!keyId || !keySecret) {
        await adminClient.from('payment_settings').upsert({
          id: 1,
          connection_status: 'error',
          updated_by: profile.id,
        });
        return jsonResponse(
          { error: 'RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET is missing in Supabase Edge Function secrets.' },
          400
        );
      }

      // Safe lightweight read check against Razorpay Orders API
      await razorpayFetch('/orders?count=1', { method: 'GET' });
      const detectedMode = keyId.startsWith('rzp_live_') ? 'live' : 'test';

      const { data: updated } = await adminClient
        .from('payment_settings')
        .upsert({
          id: 1,
          razorpay_key_id_public: keyId,
          razorpay_mode: detectedMode,
          connection_status: 'connected',
          webhook_status: webhookSecret ? 'active' : 'unverified',
          last_verified_at: new Date().toISOString(),
          updated_by: profile.id,
        })
        .select()
        .single();

      return jsonResponse({
        connected: true,
        mode: detectedMode,
        key_id_masked: `${keyId.slice(0, 12)}••••`,
        webhook_secret_configured: Boolean(webhookSecret),
        settings: updated,
      });
    }

    if (action === 'reconcile_order') {
      const orderId = String(body?.order_id || '').trim();
      const recoverCaptured = Boolean(body?.recover_captured);
      if (!orderId) {
        return jsonResponse({ error: 'order_id is required.' }, 400);
      }

      const { data: orderRow, error: ordErr } = await adminClient
        .from('orders')
        .select('*')
        .eq('id', orderId)
        .single();

      if (ordErr || !orderRow) {
        return jsonResponse({ error: 'Order not found.' }, 404);
      }

      const { data: internalPayments } = await adminClient
        .from('payments')
        .select('*')
        .eq('order_id', orderId)
        .order('created_at', { ascending: false });

      if (!orderRow.razorpay_order_id) {
        return jsonResponse({ error: 'Order has no linked Razorpay Order ID.' }, 400);
      }

      const rzpRes = await razorpayFetch(
        `/orders/${encodeURIComponent(orderRow.razorpay_order_id)}/payments`,
        { method: 'GET' }
      );
      const rzpPayments = Array.isArray(rzpRes.items) ? (rzpRes.items as Record<string, unknown>[]) : [];
      const captured = rzpPayments.find((p) => p.status === 'captured') || null;
      const latestInternal = (internalPayments || [])[0] || null;

      let mismatchReason = '';
      let reconciliationStatus: 'matched' | 'mismatch' | 'resolved' = 'matched';

      if (captured && orderRow.payment_status !== 'paid') {
        mismatchReason = `Razorpay shows captured payment ${captured.id}, while internal order status is "${orderRow.payment_status}".`;
        reconciliationStatus = 'mismatch';

        if (recoverCaptured) {
          await adminClient.rpc('confirm_razorpay_payment_tx', {
            p_order_id: orderRow.id,
            p_razorpay_order_id: String(orderRow.razorpay_order_id),
            p_razorpay_payment_id: String(captured.id),
            p_method: String(captured.method || 'other'),
            p_method_details: maskPaymentMethodDetails(captured),
            p_amount_paise: Number(captured.amount || 0),
            p_currency: String(captured.currency || 'INR'),
            p_verified_via: 'reconciliation',
          });
          reconciliationStatus = 'resolved';
        }
      } else if (!captured && orderRow.payment_status === 'paid' && orderRow.payment_method !== 'cod') {
        mismatchReason = 'Internal order is marked paid, but no captured Razorpay payment was found on gateway.';
        reconciliationStatus = 'mismatch';
      }

      if (latestInternal?.id) {
        await adminClient
          .from('payments')
          .update({
            reconciliation_status: reconciliationStatus,
            reconciliation_notes: mismatchReason || 'Verified matched against Razorpay API.',
            last_reconciled_at: new Date().toISOString(),
          })
          .eq('id', latestInternal.id);
      }

      await adminClient.from('reconciliation_logs').insert({
        payment_id: latestInternal?.id || null,
        order_id: orderRow.id,
        previous_status: orderRow.payment_status,
        provider_status: captured ? String(captured.status) : String(rzpPayments[0]?.status || 'none'),
        mismatch_reason: mismatchReason || null,
        resolution_action: recoverCaptured && captured ? 'recovered_captured_payment' : 'checked_gateway',
        notes: mismatchReason || 'Matched cleanly.',
        performed_by: profile.id,
      });

      return jsonResponse({
        order_id: orderRow.id,
        reconciliation_status: reconciliationStatus,
        mismatch_reason: mismatchReason || null,
        gateway_payments_count: rzpPayments.length,
        captured_payment_id: captured?.id || null,
      });
    }

    return jsonResponse({ error: 'Unsupported action.' }, 400);
  } catch (err) {
    if (err instanceof ResponseError) {
      return jsonResponse({ error: err.message }, err.status);
    }
    return jsonResponse({ error: err instanceof Error ? err.message : 'Reconciliation failed.' }, 500);
  }
});
