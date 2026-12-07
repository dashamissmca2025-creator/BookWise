// Shared trusted server utilities for BookWise Supabase Edge Functions.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-razorpay-signature',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};

export function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

export function getServiceAdminClient() {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Server environment is missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
  }
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function verifyCallerUser(req: Request, adminClient: ReturnType<typeof getServiceAdminClient>) {
  const authHeader = req.headers.get('Authorization') || req.headers.get('authorization') || '';
  const jwt = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!jwt) {
    throw new ResponseError('Missing Authorization Bearer token.', 401);
  }
  const { data, error } = await adminClient.auth.getUser(jwt);
  if (error || !data?.user) {
    throw new ResponseError(error?.message || 'Invalid or expired session. Please sign in again.', 401);
  }
  const { data: profile, error: profErr } = await adminClient
    .from('profiles')
    .select('id, email, full_name, phone, is_active, role_id, roles(code, is_staff)')
    .eq('id', data.user.id)
    .single();

  if (profErr || !profile) {
    throw new ResponseError(`Caller profile lookup failed: ${profErr?.message || 'not found'}`, 403);
  }
  if (!profile.is_active) {
    throw new ResponseError('Account is deactivated.', 403);
  }
  return { user: data.user, profile };
}

export async function requireAdminCaller(req: Request, adminClient: ReturnType<typeof getServiceAdminClient>) {
  const { user, profile } = await verifyCallerUser(req, adminClient);
  const roleObj = Array.isArray(profile.roles) ? profile.roles[0] : profile.roles;
  if (roleObj?.code !== 'admin') {
    throw new ResponseError('Forbidden: active Administrator role required.', 403);
  }
  return { user, profile };
}

export class ResponseError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function hmacSha256Hex(secret: string, payload: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  const x = a.trim().toLowerCase();
  const y = b.trim().toLowerCase();
  if (!x || !y || x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) {
    diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  }
  return diff === 0;
}

export function getRazorpayCredentials() {
  const keyId = (Deno.env.get('RAZORPAY_KEY_ID') ?? '').trim();
  const keySecret = (Deno.env.get('RAZORPAY_KEY_SECRET') ?? '').trim();
  const webhookSecret = (Deno.env.get('RAZORPAY_WEBHOOK_SECRET') ?? '').trim();
  return { keyId, keySecret, webhookSecret };
}

export async function razorpayFetch(path: string, init: RequestInit = {}) {
  const { keyId, keySecret } = getRazorpayCredentials();
  if (!keyId || !keySecret) {
    throw new ResponseError(
      'Razorpay backend credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured in Supabase Edge Function secrets.',
      503
    );
  }
  const basic = btoa(`${keyId}:${keySecret}`);
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    ...init,
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    parsed = { raw: text };
  }
  if (!res.ok) {
    const errDesc =
      (parsed?.error as Record<string, string> | undefined)?.description ||
      (parsed?.message as string | undefined) ||
      `Razorpay API error (${res.status})`;
    throw new ResponseError(errDesc, res.status >= 500 ? 502 : 400);
  }
  return parsed;
}

export function maskPaymentMethodDetails(rzpPayment: Record<string, unknown>) {
  const method = String(rzpPayment?.method || 'other');
  const card = (rzpPayment?.card || {}) as Record<string, unknown>;
  const safe: Record<string, unknown> = {
    method,
    bank: rzpPayment?.bank || null,
    wallet: rzpPayment?.wallet || null,
    vpa: rzpPayment?.vpa || null,
    international: Boolean(rzpPayment?.international),
  };
  if (card && Object.keys(card).length > 0) {
    safe.card_last4 = card.last4 || null;
    safe.card_network = card.network || null;
    safe.card_type = card.type || null;
    safe.card_issuer = card.issuer || null;
  }
  return safe;
}

export async function dispatchTransactionalEmail(
  adminClient: ReturnType<typeof getServiceAdminClient>,
  params: {
    idempotencyKey: string;
    recipientEmail: string;
    templateKey: string;
    subject: string;
    htmlBody: string;
    entityType?: string;
    entityId?: string;
    metadata?: Record<string, unknown>;
  }
) {
  if (!params.recipientEmail || !params.idempotencyKey) return { status: 'skipped_unconfigured' };

  const { data: existing } = await adminClient
    .from('email_logs')
    .select('id, status')
    .eq('idempotency_key', params.idempotencyKey)
    .maybeSingle();
  if (existing) {
    return { status: existing.status, deduplicated: true };
  }

  const { data: gstSettings } = await adminClient
    .from('gst_settings')
    .select('email_notifications_enabled, email_provider, email_from_name, email_from_address')
    .eq('id', 1)
    .maybeSingle();

  const resendKey = (Deno.env.get('RESEND_API_KEY') ?? '').trim();
  const fromEmail =
    (gstSettings?.email_from_address || Deno.env.get('EMAIL_FROM_ADDRESS') || '').trim();
  const fromName = (gstSettings?.email_from_name || 'BookWise').trim();

  if (!gstSettings?.email_notifications_enabled || !resendKey || !fromEmail) {
    await adminClient.from('email_logs').upsert(
      {
        idempotency_key: params.idempotencyKey,
        recipient_email: params.recipientEmail,
        template_key: params.templateKey,
        subject: params.subject,
        entity_type: params.entityType || null,
        entity_id: params.entityId || null,
        provider: gstSettings?.email_provider || 'unconfigured',
        status: 'skipped_unconfigured',
        metadata: params.metadata || {},
      },
      { onConflict: 'idempotency_key' }
    );
    return { status: 'skipped_unconfigured' };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `${fromName} <${fromEmail}>`,
        to: [params.recipientEmail],
        subject: params.subject,
        html: params.htmlBody,
      }),
    });
    const resData = await res.json();
    if (!res.ok) {
      throw new Error(resData?.message || `Email provider failed (${res.status})`);
    }
    await adminClient.from('email_logs').upsert(
      {
        idempotency_key: params.idempotencyKey,
        recipient_email: params.recipientEmail,
        template_key: params.templateKey,
        subject: params.subject,
        entity_type: params.entityType || null,
        entity_id: params.entityId || null,
        provider: 'resend',
        provider_message_id: resData?.id || null,
        status: 'sent',
        sent_at: new Date().toISOString(),
        metadata: params.metadata || {},
      },
      { onConflict: 'idempotency_key' }
    );
    return { status: 'sent', id: resData?.id };
  } catch (err) {
    await adminClient.from('email_logs').upsert(
      {
        idempotency_key: params.idempotencyKey,
        recipient_email: params.recipientEmail,
        template_key: params.templateKey,
        subject: params.subject,
        entity_type: params.entityType || null,
        entity_id: params.entityId || null,
        provider: 'resend',
        status: 'failed',
        error_message: err instanceof Error ? err.message : 'Email dispatch error',
        metadata: params.metadata || {},
      },
      { onConflict: 'idempotency_key' }
    );
    return { status: 'failed' };
  }
}
