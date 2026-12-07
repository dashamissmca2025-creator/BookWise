// BookWise Supabase Edge Function: Admin-Led Staff Account Management
// Deploy via CLI: `npx supabase functions deploy admin-staff-manage --project-ref bbiniaeadnwmocmwmirz`
// Or paste into Supabase Dashboard -> Edge Functions -> admin-staff-manage (disable Verify JWT).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ error: 'Server environment is missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.' }, 500);
    }

    const authHeader = req.headers.get('Authorization') || req.headers.get('authorization') || '';
    const jwt = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!jwt) {
      return jsonResponse({ error: 'Missing Authorization Bearer token.' }, 401);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // 1. Verify caller JWT explicitly on server
    const { data: userData, error: userErr } = await adminClient.auth.getUser(jwt);
    if (userErr || !userData?.user) {
      return jsonResponse(
        { error: userErr?.message || 'Invalid or expired authentication token. Please sign in again.' },
        401
      );
    }

    // 2. Confirm caller is an active Admin in public.profiles
    const { data: callerProfile, error: callerErr } = await adminClient
      .from('profiles')
      .select('id, email, is_active, role_id')
      .eq('id', userData.user.id)
      .single();

    if (callerErr || !callerProfile) {
      const hint =
        callerErr?.code === '42501' || callerErr?.message?.includes('permission denied')
          ? ' — Run `GRANT USAGE ON SCHEMA public TO service_role; GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;` (included in phase4_payments_gst_invoices.sql) in Supabase SQL Editor and check SUPABASE_SERVICE_ROLE_KEY.'
          : '';
      return jsonResponse(
        { error: `Caller profile lookup failed: ${callerErr?.message || 'profile not found'}${hint}` },
        403
      );
    }

    const { data: callerRoleRow, error: callerRoleErr } = await adminClient
      .from('roles')
      .select('code')
      .eq('id', callerProfile.role_id)
      .single();

    if (callerRoleErr || !callerProfile.is_active || callerRoleRow?.code !== 'admin') {
      return jsonResponse(
        {
          error: `Forbidden (${callerProfile.email}): active Administrator role required (current role: "${callerRoleRow?.code ?? 'unknown'}", active: ${callerProfile.is_active}).`,
        },
        403
      );
    }

    const payload = await req.json();
    const action = payload?.action;

    if (action === 'create_staff_user') {
      const email = String(payload?.email || '').trim().toLowerCase();
      const password = String(payload?.password || '');
      const fullName = String(payload?.full_name || '').trim();
      const phone = payload?.phone ? String(payload.phone).trim() : null;
      const roleCode = String(payload?.role_code || '').trim();
      const staffCode = payload?.staff_code ? String(payload.staff_code).trim() : null;
      const department = payload?.department ? String(payload.department).trim() : null;
      const designation = payload?.designation ? String(payload.designation).trim() : null;
      const joiningDate = payload?.joining_date || null;

      if (!email || !password || password.length < 8 || !fullName) {
        return jsonResponse({ error: 'Valid email, full name, and password (min 8 chars) are required.' }, 400);
      }

      if (!['manager', 'inventory_staff', 'order_staff'].includes(roleCode)) {
        return jsonResponse(
          { error: 'Staff provisioning only permits manager, inventory_staff, or order_staff roles.' },
          400
        );
      }

      const { data: roleRow, error: roleErr } = await adminClient
        .from('roles')
        .select('id, code, name')
        .eq('code', roleCode)
        .eq('is_staff', true)
        .single();

      if (roleErr || !roleRow) {
        return jsonResponse({ error: `Role "${roleCode}" not found.` }, 400);
      }

      const { data: createdAuth, error: createErr } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });

      if (createErr || !createdAuth?.user) {
        return jsonResponse({ error: createErr?.message || 'Failed to create Auth account.' }, 400);
      }

      const newUserId = createdAuth.user.id;

      // Update profile created by handle_new_auth_user trigger (or insert if missing)
      const { error: profErr } = await adminClient.from('profiles').upsert(
        {
          id: newUserId,
          email,
          full_name: fullName,
          phone,
          role_id: roleRow.id,
          is_active: true,
        },
        { onConflict: 'id' }
      );

      if (profErr) {
        return jsonResponse({ error: `Profile update failed: ${profErr.message}` }, 400);
      }

      if (staffCode || department || designation || joiningDate) {
        const { error: spErr } = await adminClient.from('staff_profiles').upsert(
          {
            user_id: newUserId,
            staff_code: staffCode || null,
            department: department || null,
            designation: designation || null,
            joining_date: joiningDate || null,
          },
          { onConflict: 'user_id' }
        );
        if (spErr) {
          return jsonResponse(
            {
              error: `User created as ${roleRow.name}, but staff HR metadata failed: ${spErr.message} (verify phase3_staff_setup.sql was run).`,
            },
            400
          );
        }
      }

      await adminClient.from('activity_logs').insert({
        actor_id: callerProfile.id,
        actor_email_snapshot: callerProfile.email,
        actor_role_snapshot: 'admin',
        action: 'staff_member.provisioned',
        entity_type: 'profile',
        entity_id: newUserId,
        summary: `Provisioned staff account ${email} as ${roleRow.name}`,
        metadata: { role_code: roleCode, staff_code: staffCode, department, designation },
      });

      return jsonResponse({ user_id: newUserId, email, role_code: roleCode });
    }

    if (action === 'set_staff_active') {
      const targetUserId = String(payload?.user_id || '').trim();
      const isActive = Boolean(payload?.is_active);
      if (!targetUserId || targetUserId === callerProfile.id) {
        return jsonResponse({ error: 'Cannot change your own active status here.' }, 400);
      }

      const { error: upErr } = await adminClient
        .from('profiles')
        .update({ is_active: isActive })
        .eq('id', targetUserId);
      if (upErr) return jsonResponse({ error: upErr.message }, 400);

      await adminClient.auth.admin.updateUserById(targetUserId, {
        ban_duration: isActive ? 'none' : '876000h',
      });

      await adminClient.from('activity_logs').insert({
        actor_id: callerProfile.id,
        actor_email_snapshot: callerProfile.email,
        actor_role_snapshot: 'admin',
        action: isActive ? 'staff_member.activated' : 'staff_member.deactivated',
        entity_type: 'profile',
        entity_id: targetUserId,
        summary: `${isActive ? 'Activated' : 'Deactivated'} staff account ${targetUserId}`,
      });

      return jsonResponse({ user_id: targetUserId, is_active: isActive });
    }

    return jsonResponse({ error: 'Unsupported action.' }, 400);
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Unexpected server error.' }, 500);
  }
});
