import { requireSupabase } from '@/lib/supabaseClient';
import { logActivity } from './auditService';

// ---- DASHBOARD ----
export async function fetchDashboardMetrics({ fromDate, toDate } = {}) {
  const supabase = requireSupabase();

  let ordersQuery = supabase
    .from('orders')
    .select('id, order_number, customer_name_snapshot, grand_total, order_status, payment_status, placed_at')
    .order('placed_at', { ascending: false });

  if (fromDate) ordersQuery = ordersQuery.gte('placed_at', `${fromDate}T00:00:00Z`);
  if (toDate) ordersQuery = ordersQuery.lte('placed_at', `${toDate}T23:59:59Z`);

  const [
    { data: orders, error: ordErr },
    { count: totalBooks, error: bookErr },
    { data: inventoryRows, error: invErr },
    { data: customers, error: custErr },
    { data: orderItems, error: oiErr },
    { data: recentLogs, error: logErr },
  ] = await Promise.all([
    ordersQuery,
    supabase.from('books').select('id', { count: 'exact', head: true }),
    supabase
      .from('inventory')
      .select('id, stock_quantity, low_stock_threshold, book:books(id, title), variant:book_variants(variant_title, sku, selling_price)'),
    supabase
      .from('profiles')
      .select('id, full_name, email, created_at, roles!inner(code)')
      .eq('roles.code', 'customer')
      .order('created_at', { ascending: false })
      .limit(8),
    supabase.from('order_items').select('book_id, title_snapshot, quantity, line_total'),
    supabase.from('activity_logs').select('*').order('created_at', { ascending: false }).limit(8),
  ]);

  if (ordErr) throw ordErr;
  if (bookErr) throw bookErr;
  if (invErr) throw invErr;
  if (custErr) throw custErr;
  if (oiErr) throw oiErr;
  if (logErr) throw logErr;

  const validSalesOrders = (orders || []).filter((o) => !['cancelled', 'refunded'].includes(o.order_status));
  const totalSales = validSalesOrders.reduce((acc, o) => acc + Number(o.grand_total || 0), 0);
  const pendingOrders = (orders || []).filter((o) => ['pending', 'confirmed', 'processing', 'packed'].includes(o.order_status)).length;

  const lowStockItems = (inventoryRows || []).filter(
    (row) => row.stock_quantity > 0 && row.stock_quantity <= row.low_stock_threshold
  );
  const outOfStockItems = (inventoryRows || []).filter((row) => row.stock_quantity === 0);
  const retailInventoryValue = (inventoryRows || []).reduce(
    (acc, row) => acc + Number(row.stock_quantity || 0) * Number(row.variant?.selling_price || 0),
    0
  );

  // Order status distribution
  const statusCounts = {};
  for (const o of orders || []) {
    statusCounts[o.order_status] = (statusCounts[o.order_status] || 0) + 1;
  }

  // Sales trends by day
  const trendMap = {};
  for (const o of validSalesOrders) {
    const day = o.placed_at ? o.placed_at.slice(0, 10) : 'Unknown';
    trendMap[day] = (trendMap[day] || 0) + Number(o.grand_total || 0);
  }
  const salesTrend = Object.entries(trendMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-14)
    .map(([date, amount]) => ({ date, amount }));

  // Bestselling books derived from real order_items
  const bookAgg = {};
  for (const item of orderItems || []) {
    const key = item.book_id || item.title_snapshot;
    if (!bookAgg[key]) {
      bookAgg[key] = { title: item.title_snapshot, units: 0, revenue: 0 };
    }
    bookAgg[key].units += Number(item.quantity || 0);
    bookAgg[key].revenue += Number(item.line_total || 0);
  }
  const bestsellingBooks = Object.values(bookAgg)
    .sort((a, b) => b.units - a.units)
    .slice(0, 5);

  // Total customer count query
  const { count: totalCustomers } = await supabase
    .from('profiles')
    .select('id, roles!inner(code)', { count: 'exact', head: true })
    .eq('roles.code', 'customer');

  return {
    totalSales,
    totalOrders: (orders || []).length,
    totalBooks: totalBooks || 0,
    totalCustomers: totalCustomers || 0,
    retailInventoryValue,
    lowStockCount: lowStockItems.length,
    outOfStockCount: outOfStockItems.length,
    pendingOrders,
    recentOrders: (orders || []).slice(0, 6),
    recentCustomers: customers || [],
    inventoryAlerts: [...outOfStockItems, ...lowStockItems].slice(0, 8),
    statusCounts,
    salesTrend,
    bestsellingBooks,
    recentLogs: recentLogs || [],
  };
}

// ---- STAFF & ACCESS MANAGEMENT ----
export async function fetchStaffAndPermissions() {
  const supabase = requireSupabase();
  const [
    { data: roles, error: rErr },
    { data: permissions, error: pErr },
    { data: rolePermissions, error: rpErr },
    { data: staffMembers, error: sErr },
    spRes,
    upRes,
  ] = await Promise.all([
    supabase.from('roles').select('*').order('code', { ascending: true }),
    supabase.from('permissions').select('*').order('module', { ascending: true }).order('name', { ascending: true }),
    supabase.from('role_permissions').select('*'),
    supabase
      .from('profiles')
      .select('id, email, full_name, phone, is_active, created_at, last_login_at, role_id, roles!inner(id, code, name, is_staff)')
      .eq('roles.is_staff', true)
      .order('created_at', { ascending: false }),
    supabase.from('staff_profiles').select('*'),
    supabase.from('user_permissions').select('*'),
  ]);
  if (rErr) throw rErr;
  if (pErr) throw pErr;
  if (rpErr) throw rpErr;
  if (sErr) throw sErr;

  return {
    roles: roles || [],
    permissions: permissions || [],
    rolePermissions: rolePermissions || [],
    staffMembers: staffMembers || [],
    staffProfiles: !spRes?.error ? spRes.data || [] : [],
    userPermissions: !upRes?.error ? upRes.data || [] : [],
  };
}

export async function toggleRolePermission({ roleId, permissionId, enabled, actorId }) {
  const supabase = requireSupabase();
  if (enabled) {
    const { error } = await supabase
      .from('role_permissions')
      .insert({ role_id: roleId, permission_id: permissionId, granted_by: actorId });
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from('role_permissions')
      .delete()
      .eq('role_id', roleId)
      .eq('permission_id', permissionId);
    if (error) throw error;
  }
  await logActivity({
    action: 'staff_permission.updated',
    entityType: 'role_permissions',
    entityId: `${roleId}:${permissionId}`,
    summary: `${enabled ? 'Granted' : 'Revoked'} permission on role`,
  });
}

export async function updateUserRoleAndStatus({ userId, roleId, isActive, email }) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('profiles')
    .update({ role_id: roleId, is_active: isActive })
    .eq('id', userId)
    .select()
    .single();
  if (error) throw error;

  // Optionally sync Auth ban via Edge Function if deployed (best-effort; DB RLS already enforces is_active)
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    await supabase.functions.invoke('admin-staff-manage', {
      body: { action: 'set_staff_active', user_id: userId, is_active: isActive },
      headers: session?.access_token
        ? { Authorization: `Bearer ${session.access_token}` }
        : undefined,
    });
  } catch {
    // Edge Function may not be deployed yet; profiles.is_active remains authoritative in RLS
  }

  await logActivity({
    action: 'staff_member.updated',
    entityType: 'profile',
    entityId: userId,
    summary: `Updated role/status for ${email}`,
  });
  return data;
}

export async function upsertStaffMetadata({ userId, staffCode, department, designation, joiningDate, notes }) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('upsert_staff_profile_admin', {
    p_user_id: userId,
    p_staff_code: staffCode || null,
    p_department: department || null,
    p_designation: designation || null,
    p_joining_date: joiningDate || null,
    p_notes: notes || null,
  });
  if (error) throw error;
  return data;
}

export async function setUserPermissionOverride({ userId, permissionId, effect, reason }) {
  const supabase = requireSupabase();
  const { error } = await supabase.rpc('set_user_permission_override', {
    p_user_id: userId,
    p_permission_id: permissionId,
    p_effect: effect,
    p_reason: reason || null,
  });
  if (error) throw error;
}

async function extractFunctionErrorMessage(error) {
  if (!error) return 'Unknown Edge Function error.';
  if (error.context && typeof error.context.json === 'function') {
    try {
      const parsed = await error.context.clone().json();
      if (parsed?.error) return parsed.error;
      if (parsed?.message) return parsed.message;
    } catch {
      // Fallback to text below
    }
  }
  if (error.context && typeof error.context.text === 'function') {
    try {
      const txt = await error.context.text();
      if (txt) return txt;
    } catch {
      // Ignore
    }
  }
  return error.message || 'Unable to invoke admin-staff-manage Edge Function.';
}

export async function provisionStaffAccount(payload) {
  const supabase = requireSupabase();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const { data, error } = await supabase.functions.invoke('admin-staff-manage', {
    body: { action: 'create_staff_user', ...payload },
    headers: session?.access_token
      ? { Authorization: `Bearer ${session.access_token}` }
      : undefined,
  });

  if (error) {
    const detailed = await extractFunctionErrorMessage(error);
    const isNotDeployed =
      detailed.includes('Failed to send a request') ||
      detailed.includes('FunctionsFetchError') ||
      detailed.includes('404');
    throw new Error(
      isNotDeployed
        ? 'Edge Function "admin-staff-manage" is not deployed on Supabase yet. Use the "Assign Existing Auth User" tab or deploy the Edge Function.'
        : detailed
    );
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

export async function promoteExistingUserToStaff({
  email,
  fullName,
  phone,
  roleCode,
  staffCode,
  department,
  designation,
}) {
  const supabase = requireSupabase();
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail) {
    throw new Error('Email address is required.');
  }
  if (!['manager', 'inventory_staff', 'order_staff'].includes(roleCode)) {
    throw new Error('Only Manager, Inventory Staff, or Order Staff roles can be assigned here.');
  }

  const [{ data: existingProfile, error: profErr }, { data: targetRole, error: roleErr }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, email, full_name, phone, roles ( code )')
      .ilike('email', normalizedEmail)
      .maybeSingle(),
    supabase.from('roles').select('id, code, name').eq('code', roleCode).eq('is_staff', true).single(),
  ]);

  if (profErr) throw profErr;
  if (roleErr || !targetRole) throw new Error(`Role "${roleCode}" not found in database.`);

  if (!existingProfile) {
    throw new Error(
      `No Auth profile found for "${normalizedEmail}". First create the user in Supabase Dashboard -> Authentication -> Users -> Add User (check Auto Confirm User), then submit this form again.`
    );
  }

  if (existingProfile.roles?.code === 'admin') {
    throw new Error('Administrator accounts cannot be modified through staff onboarding.');
  }

  const updateFields = {
    role_id: targetRole.id,
    is_active: true,
  };
  if (fullName?.trim()) updateFields.full_name = fullName.trim();
  if (phone?.trim()) updateFields.phone = phone.trim();

  const { data: updated, error: upErr } = await supabase
    .from('profiles')
    .update(updateFields)
    .eq('id', existingProfile.id)
    .select()
    .single();
  if (upErr) throw upErr;

  if (staffCode || department || designation) {
    await upsertStaffMetadata({
      userId: existingProfile.id,
      staffCode,
      department,
      designation,
    });
  }

  await logActivity({
    action: 'staff_member.promoted',
    entityType: 'profile',
    entityId: existingProfile.id,
    summary: `Assigned ${existingProfile.email} to ${targetRole.name}`,
    metadata: { role_code: roleCode, staff_code: staffCode || null, department: department || null },
  });

  return updated;
}

// ---- NOTIFICATIONS & ACTIVITY LOGS ----
export async function fetchNotifications() {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data || [];
}

export async function markNotificationRead(id) {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

export async function fetchActivityLogs(limit = 200) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('activity_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}
