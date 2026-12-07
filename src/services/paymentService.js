import { getEdgeFunctionUrl } from '@/config/appConfig';
import { buildRazorpayCheckoutOptions, detectDevicePlatform, isMobileBrowser } from '@/lib/razorpayOptions';
import { requireSupabase } from '@/lib/supabaseClient';
import { logActivity } from './auditService';

export { buildRazorpayCheckoutOptions, detectDevicePlatform, isMobileBrowser };

let razorpayScriptPromise = null;

export function loadRazorpayCheckoutScript() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay Checkout can only run in a browser.'));
  }
  if (window.Razorpay) {
    return Promise.resolve(window.Razorpay);
  }
  if (!razorpayScriptPromise) {
    razorpayScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(window.Razorpay);
      script.onerror = () => {
        razorpayScriptPromise = null;
        reject(new Error('Failed to load Razorpay Checkout script. Check your internet connection.'));
      };
      document.body.appendChild(script);
    });
  }
  return razorpayScriptPromise;
}

async function invokeFunction(functionName, body) {
  const client = requireSupabase();
  const {
    data: { session },
  } = await client.auth.getSession();

  const { data, error } = await client.functions.invoke(functionName, {
    body,
    headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined,
  });

  if (error) {
    let message = error.message || `Edge Function ${functionName} failed.`;
    if (error.context && typeof error.context.json === 'function') {
      try {
        const parsed = await error.context.clone().json();
        if (parsed?.error) message = parsed.error;
      } catch {
        // Ignore non-JSON body
      }
    }
    throw new Error(message);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

export async function openOrderRazorpayCheckout({
  createPayload,
  preferredMethod = 'upi',
  onAlreadyPaid,
  onOrderReserved,
  onVerifying,
  onVerified,
  onFailure,
  onCancel,
}) {
  const [RazorpayCtor, orderRes] = await Promise.all([
    loadRazorpayCheckoutScript(),
    createRazorpayOrder(createPayload),
  ]);

  if (orderRes.already_paid) {
    await onAlreadyPaid?.(orderRes);
    return orderRes;
  }

  onOrderReserved?.(orderRes);

  let paymentSettled = false;

  const options = buildRazorpayCheckoutOptions({
    orderRes,
    preferredMethod,
    onHandler: async (response) => {
      paymentSettled = true;
      onVerifying?.(true);
      try {
        const verifyRes = await verifyRazorpayPayment({
          order_id: orderRes.order_id,
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature,
        });
        if (!verifyRes?.verified) {
          throw new Error(verifyRes?.error || 'Your payment is being verified. Please check My Orders.');
        }
        await onVerified?.(orderRes, verifyRes);
      } catch (err) {
        onFailure?.(orderRes, err?.message || 'Unable to verify payment right now.', 'VERIFICATION_PENDING');
      } finally {
        onVerifying?.(false);
      }
    },
    onDismiss: async () => {
      if (paymentSettled) return;
      try {
        await reportRazorpayFailureOrCancel({
          orderId: orderRes.order_id,
          razorpayOrderId: orderRes.razorpay_order_id,
          status: 'cancelled',
          description: 'Checkout closed before payment completion.',
        });
      } catch {
        // Non-fatal status telemetry
      }
      onCancel?.(orderRes);
    },
  });

  const rzp = new RazorpayCtor(options);
  rzp.on('payment.failed', async (failResp) => {
    paymentSettled = true;
    const errInfo = failResp?.error || {};
    const reason = errInfo.reason || '';
    const desc = errInfo.description || 'Payment failed. Please try again.';
    const isExpired = reason.toLowerCase().includes('timeout') || errInfo.code === 'BAD_REQUEST_ERROR' && desc.toLowerCase().includes('expired');

    try {
      await reportRazorpayFailureOrCancel({
        orderId: orderRes.order_id,
        razorpayOrderId: orderRes.razorpay_order_id,
        status: isExpired ? 'expired' : 'failed',
        code: errInfo.code,
        description: desc,
      });
    } catch {
      // Non-fatal status telemetry
    }
    onFailure?.(orderRes, desc, errInfo.code || (isExpired ? 'PAYMENT_EXPIRED' : 'PAYMENT_FAILED'));
  });

  rzp.open();
  return orderRes;
}

// ---- CUSTOMER RAZORPAY CHECKOUT ----
export async function createRazorpayOrder(payload) {
  return invokeFunction('create-razorpay-order', payload);
}

export async function verifyRazorpayPayment(payload) {
  return invokeFunction('verify-razorpay-payment', { action: 'verify_payment', ...payload });
}

export async function reportRazorpayFailureOrCancel({ orderId, razorpayOrderId, status = 'failed', code, description }) {
  const action =
    status === 'cancelled'
      ? 'mark_cancelled'
      : status === 'expired'
        ? 'mark_expired'
        : 'mark_failed';
  return invokeFunction('verify-razorpay-payment', {
    action,
    order_id: orderId,
    razorpay_order_id: razorpayOrderId,
    code,
    description,
  });
}

// ---- INVOICES & PDF DOWNLOAD ----
export async function issueOrderInvoice(orderId) {
  const client = requireSupabase();
  const { data, error } = await client.rpc('issue_invoice_for_order', {
    p_order_id: orderId,
    p_force_type: null,
  });
  if (error) throw error;
  return data;
}

export async function downloadInvoicePdf({ orderId, invoiceId, invoiceNumber }) {
  const client = requireSupabase();
  const {
    data: { session },
  } = await client.auth.getSession();
  if (!session?.access_token) {
    throw new Error('Please sign in to download this invoice.');
  }

  const endpoint = getEdgeFunctionUrl('generate-invoice-pdf');
  const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || '';
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      apikey: anonKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ order_id: orderId, invoice_id: invoiceId }),
  });

  if (!res.ok) {
    const errJson = await res.json().catch(() => null);
    throw new Error(errJson?.error || 'Unable to generate PDF invoice.');
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${invoiceNumber || 'BookWise-Invoice'}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// ---- ADMIN TRANSACTIONS, REFUNDS & RECONCILIATION ----
export async function fetchAdminTransactions() {
  const client = requireSupabase();
  const [{ data: payments, error: pErr }, { data: attempts }, { data: refunds }, { data: webhooks }] =
    await Promise.all([
      client
        .from('payments')
        .select('*, order:orders(id, order_number, customer_name_snapshot, customer_email_snapshot, order_status, payment_method, payment_status, grand_total)')
        .order('created_at', { ascending: false }),
      client
        .from('payment_attempts')
        .select('*, order:orders(order_number)')
        .order('created_at', { ascending: false })
        .limit(100),
      client
        .from('payment_refunds')
        .select('*, order:orders(order_number)')
        .order('created_at', { ascending: false }),
      client
        .from('webhook_events')
        .select('*')
        .order('received_at', { ascending: false })
        .limit(100),
    ]);

  if (pErr) throw pErr;
  return {
    payments: payments || [],
    attempts: attempts || [],
    refunds: refunds || [],
    webhooks: webhooks || [],
  };
}

export async function fetchCustomerOrderPayments(orderId) {
  const client = requireSupabase();
  const [{ data: payments }, { data: refunds }, { data: creditNotes }] = await Promise.all([
    client.from('payments').select('*').eq('order_id', orderId).order('created_at', { ascending: false }),
    client.from('payment_refunds').select('*').eq('order_id', orderId).order('created_at', { ascending: false }),
    client.from('credit_notes').select('*').eq('order_id', orderId).order('issued_at', { ascending: false }),
  ]);
  return {
    payments: payments || [],
    refunds: refunds || [],
    creditNotes: creditNotes || [],
  };
}

export async function initiateRazorpayRefund({ paymentId, amountRupees, reason, idempotencyKey }) {
  return invokeFunction('refund-razorpay-payment', {
    payment_id: paymentId,
    amount_rupees: amountRupees,
    reason,
    idempotency_key: idempotencyKey,
  });
}

export async function reconcileOrderPayment(orderId, recoverCaptured = false) {
  return invokeFunction('reconcile-razorpay-payment', {
    action: 'reconcile_order',
    order_id: orderId,
    recover_captured: recoverCaptured,
  });
}

export async function verifyRazorpayConnection() {
  return invokeFunction('reconcile-razorpay-payment', { action: 'verify_connection' });
}

export async function recordCodCollection({ orderId, collectedAmount, reference, notes }) {
  const client = requireSupabase();
  const { data, error } = await client.rpc('record_cod_collection', {
    p_order_id: orderId,
    p_collected_amount: Number(collectedAmount),
    p_reference: reference || null,
    p_notes: notes || null,
  });
  if (error) throw error;
  return data;
}

// ---- PAYMENT SETTINGS & PINCODE RULES ----
export async function fetchPaymentSettings() {
  const client = requireSupabase();
  const { data, error } = await client.from('payment_settings').select('*').eq('id', 1).maybeSingle();
  if (error) throw error;
  return data;
}

export async function savePaymentSettings(payload, actorId) {
  const client = requireSupabase();
  const { data, error } = await client
    .from('payment_settings')
    .upsert({ id: 1, ...payload, updated_by: actorId })
    .select()
    .single();
  if (error) throw error;
  await logActivity({
    action: 'payment_settings.updated',
    entityType: 'payment_settings',
    entityId: '1',
    summary: `Updated Razorpay settings (enabled: ${Boolean(data.razorpay_enabled)}, mode: ${data.razorpay_mode})`,
  });
  return data;
}

export async function fetchPincodeRules() {
  const client = requireSupabase();
  const { data, error } = await client.from('shipping_pincode_rules').select('*').order('pincode', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function savePincodeRule(payload, id = null) {
  const client = requireSupabase();
  if (id) {
    const { data, error } = await client.from('shipping_pincode_rules').update(payload).eq('id', id).select().single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await client.from('shipping_pincode_rules').insert(payload).select().single();
  if (error) throw error;
  return data;
}

export async function deletePincodeRule(id) {
  const client = requireSupabase();
  const { error } = await client.from('shipping_pincode_rules').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchEmailLogs() {
  const client = requireSupabase();
  const { data, error } = await client.from('email_logs').select('*').order('created_at', { ascending: false }).limit(50);
  if (error) throw error;
  return data || [];
}
