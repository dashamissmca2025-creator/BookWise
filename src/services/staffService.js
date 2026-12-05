import { requireSupabase } from '@/lib/supabaseClient';

// Safely check permission helper using resolved array
function allow(perms, isAdmin, key) {
  return Boolean(isAdmin || (Array.isArray(perms) && perms.includes(key)));
}

// ---- DASHBOARD (STRICTLY PERMISSION-SCOPED QUERIES) ----
export async function fetchStaffDashboardData({ userId, permissions = [], isAdmin = false, fromDate, toDate } = {}) {
  const supabase = requireSupabase();

  const canOrders = allow(permissions, isAdmin, 'orders.view');
  const canInventory = allow(permissions, isAdmin, 'inventory.view');
  const canTasks = allow(permissions, isAdmin, 'tasks.view') || allow(permissions, isAdmin, 'tasks.manage');
  const canTasksManage = allow(permissions, isAdmin, 'tasks.manage');
  const canNotifications = allow(permissions, isAdmin, 'notifications.view');
  const canShipments = allow(permissions, isAdmin, 'shipments.view') || canOrders;
  const canAllLogs = allow(permissions, isAdmin, 'logs.view');
  const canOwnLogs = allow(permissions, isAdmin, 'activity.view_own');

  const tasks = [];

  // 1. Orders summary (only if orders.view)
  if (canOrders) {
    let q = supabase
      .from('orders')
      .select('id, order_number, order_status, payment_status, placed_at, assigned_staff_id, customer_name_snapshot, courier_name, tracking_number')
      .order('placed_at', { ascending: false })
      .limit(200);
    if (fromDate) q = q.gte('placed_at', `${fromDate}T00:00:00Z`);
    if (toDate) q = q.lte('placed_at', `${toDate}T23:59:59Z`);
    tasks.push(q.then((res) => ({ key: 'orders', res })));
  }

  // 2. Inventory summary (only if inventory.view)
  if (canInventory) {
    tasks.push(
      supabase
        .from('inventory')
        .select('id, book_id, variant_id, stock_quantity, reserved_quantity, low_stock_threshold, book:books(id, title, slug), variant:book_variants(id, variant_title, sku)')
        .order('stock_quantity', { ascending: true })
        .then((res) => ({ key: 'inventory', res }))
    );
    tasks.push(
      supabase
        .from('stock_movements')
        .select('id, movement_type, quantity_changed, new_quantity, reason, created_at, book:books(title), variant:book_variants(sku)')
        .order('created_at', { ascending: false })
        .limit(8)
        .then((res) => ({ key: 'movements', res }))
    );
  }

  // 3. Assigned tasks
  if (canTasks) {
    let tq = supabase
      .from('staff_tasks')
      .select('id, title, priority, status, due_date, assigned_to, created_at, assignee:profiles!staff_tasks_assigned_to_fkey(full_name, email)')
      .order('due_date', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: false })
      .limit(25);
    if (!canTasksManage && userId) {
      tq = tq.eq('assigned_to', userId);
    }
    tasks.push(tq.then((res) => ({ key: 'staffTasks', res })));
  }

  // 4. Notifications
  if (canNotifications && userId) {
    tasks.push(
      supabase
        .from('notifications')
        .select('id, type, severity, title, message, entity_type, entity_id, recipient_user_id, is_read, created_at')
        .order('created_at', { ascending: false })
        .limit(12)
        .then((res) => ({ key: 'notifications', res }))
    );
    tasks.push(
      supabase
        .from('notification_reads')
        .select('notification_id')
        .eq('user_id', userId)
        .then((res) => ({ key: 'reads', res }))
    );
  }

  // 5. Shipments
  if (canShipments) {
    tasks.push(
      supabase
        .from('shipments')
        .select('id, order_id, status, courier_name, tracking_number, updated_at, orders(order_number)')
        .order('updated_at', { ascending: false })
        .limit(25)
        .then((res) => ({ key: 'shipments', res }))
    );
  }

  // 6. Recent Activity Logs
  if (canAllLogs || (canOwnLogs && userId)) {
    let lq = supabase.from('activity_logs').select('*').order('created_at', { ascending: false }).limit(8);
    if (!canAllLogs && userId) {
      lq = lq.eq('actor_id', userId);
    }
    tasks.push(lq.then((res) => ({ key: 'logs', res })));
  }

  const results = await Promise.all(tasks);
  const map = {};
  for (const item of results) {
    // Gracefully skip if Phase 3 table doesn't exist yet before migration execution
    if (item.res?.error) {
      if (['staffTasks', 'reads', 'shipments'].includes(item.key)) {
        map[item.key] = [];
        continue;
      }
      throw item.res.error;
    }
    map[item.key] = item.res.data || [];
  }

  const orders = map.orders || [];
  const inventory = map.inventory || [];
  const readSet = new Set((map.reads || []).map((r) => r.notification_id));
  const notifications = (map.notifications || []).map((n) => ({
    ...n,
    is_read_effective: Boolean(readSet.has(n.id) || (n.recipient_user_id === userId && n.is_read)),
  }));

  return {
    orders: {
      total: orders.length,
      pendingProcessing: orders.filter((o) => ['pending', 'confirmed', 'processing'].includes(o.order_status)).length,
      awaitingPacking: orders.filter((o) => ['confirmed', 'processing'].includes(o.order_status)).length,
      awaitingDispatch: orders.filter((o) => o.order_status === 'packed').length,
      inTransit: orders.filter((o) => ['shipped', 'in_transit', 'out_for_delivery'].includes(o.order_status)).length,
      assignedToMe: orders.filter((o) => o.assigned_staff_id === userId && !['delivered', 'cancelled', 'refunded'].includes(o.order_status)).length,
      recent: orders.slice(0, 8),
    },
    inventory: {
      totalVariants: inventory.length,
      lowStockItems: inventory.filter((row) => row.stock_quantity > 0 && row.stock_quantity <= row.low_stock_threshold),
      outOfStockItems: inventory.filter((row) => row.stock_quantity === 0),
      recentMovements: map.movements || [],
    },
    tasks: map.staffTasks || [],
    notifications,
    unreadNotificationCount: notifications.filter((n) => !n.is_read_effective).length,
    shipments: map.shipments || [],
    shipmentExceptions: (map.shipments || []).filter((s) => ['failed', 'returned'].includes(s.status)),
    recentLogs: map.logs || [],
  };
}

// ---- PROFILE ----
export async function updateOwnStaffProfile({ fullName, phone, avatarPath }) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('update_own_staff_profile', {
    p_full_name: fullName,
    p_phone: phone || null,
    p_avatar_path: avatarPath || null,
  });
  if (error) throw error;
  return data;
}

// ---- ASSIGNABLE STAFF ----
export async function fetchAssignableStaff() {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, is_active, roles!inner(code, name, is_staff)')
    .eq('is_active', true)
    .eq('roles.is_staff', true)
    .order('full_name', { ascending: true });
  if (error) throw error;
  return data || [];
}

// ---- ORDERS & ASSIGNMENT ----
export async function fetchStaffOrders() {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('orders')
    .select(
      `
      *,
      order_items(id, quantity),
      assigned_staff:profiles!orders_assigned_staff_id_fkey(id, full_name, email),
      shipment:shipments(id, status, courier_name, tracking_number, dispatched_at, delivered_at)
    `
    )
    .order('placed_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function fetchStaffOrderDetail(orderId) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('orders')
    .select(
      `
      *,
      order_items(*),
      order_status_history(*, actor:profiles(full_name, email)),
      assigned_staff:profiles!orders_assigned_staff_id_fkey(id, full_name, email),
      shipment:shipments(*, shipment_events(*, actor:profiles(full_name, email)))
    `
    )
    .eq('id', orderId)
    .single();
  if (error) throw error;
  return data;
}

export async function assignOrderToStaff({ orderId, staffId, note }) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('assign_order_to_staff', {
    p_order_id: orderId,
    p_staff_id: staffId || null,
    p_note: note || null,
  });
  if (error) throw error;
  return data;
}

// ---- SHIPMENTS ----
export async function fetchShipments() {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('shipments')
    .select(
      `
      *,
      order:orders(id, order_number, order_status, customer_name_snapshot, shipping_address_snapshot, placed_at),
      shipment_events(*, actor:profiles(full_name, email))
    `
    )
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function upsertShipmentUpdate({ orderId, status, courierName, trackingNumber, location, description }) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('upsert_shipment_update', {
    p_order_id: orderId,
    p_status: status,
    p_courier_name: courierName || null,
    p_tracking_number: trackingNumber || null,
    p_location: location || null,
    p_description: description || null,
  });
  if (error) throw error;
  return data;
}

// ---- TASKS ----
export async function fetchStaffTasks() {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('staff_tasks')
    .select(
      `
      *,
      assignee:profiles!staff_tasks_assigned_to_fkey(id, full_name, email),
      creator:profiles!staff_tasks_created_by_fkey(id, full_name, email),
      staff_task_history(*, actor:profiles(full_name, email))
    `
    )
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function createStaffTask({ title, description, assignedTo, priority, dueDate, entityType, entityId }) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('create_staff_task', {
    p_title: title,
    p_description: description || null,
    p_assigned_to: assignedTo || null,
    p_priority: priority || 'medium',
    p_due_date: dueDate || null,
    p_entity_type: entityType || null,
    p_entity_id: entityId || null,
  });
  if (error) throw error;
  return data;
}

export async function updateStaffTaskStatus({ taskId, toStatus, note }) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('update_staff_task_status', {
    p_task_id: taskId,
    p_to_status: toStatus,
    p_note: note || null,
  });
  if (error) throw error;
  return data;
}

// ---- NOTIFICATIONS ----
export async function fetchStaffNotifications(userId) {
  const supabase = requireSupabase();
  const [{ data: items, error: nErr }, { data: reads, error: rErr }] = await Promise.all([
    supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(100),
    supabase.from('notification_reads').select('notification_id, read_at').eq('user_id', userId),
  ]);
  if (nErr) throw nErr;
  const readMap = new Map((!rErr && reads ? reads : []).map((r) => [r.notification_id, r.read_at]));
  return (items || []).map((n) => ({
    ...n,
    is_read_effective: Boolean(readMap.has(n.id) || (n.recipient_user_id === userId && n.is_read)),
    read_at_effective: readMap.get(n.id) || n.read_at || null,
  }));
}

export async function markStaffNotificationRead(notificationId) {
  const supabase = requireSupabase();
  const { error } = await supabase.rpc('mark_staff_notification_read', { p_notification_id: notificationId });
  if (error) throw error;
}

export async function markAllStaffNotificationsRead() {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('mark_all_staff_notifications_read');
  if (error) throw error;
  return data;
}

// ---- ACTIVITY LOGS ----
export async function fetchStaffActivityLogs({ userId, canViewAll, limit = 150 }) {
  const supabase = requireSupabase();
  let query = supabase.from('activity_logs').select('*').order('created_at', { ascending: false }).limit(limit);
  if (!canViewAll && userId) {
    query = query.eq('actor_id', userId);
  }
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

// ---- SUPPORT TICKETS ----
export async function fetchSupportTickets() {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('support_tickets')
    .select(
      `
      *,
      customer:profiles!support_tickets_customer_id_fkey(id, full_name, email),
      assignee:profiles!support_tickets_assigned_to_fkey(id, full_name, email),
      order:orders(id, order_number, order_status),
      support_ticket_messages(*, sender:profiles(full_name, email))
    `
    )
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function createSupportTicket({ subject, message, customerId, orderId, priority }) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('create_support_ticket', {
    p_subject: subject,
    p_message: message,
    p_customer_id: customerId || null,
    p_order_id: orderId || null,
    p_priority: priority || 'medium',
  });
  if (error) throw error;
  return data;
}

export async function updateSupportTicketAndReply({ ticketId, status, assignedTo, message, isInternal = true }) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('update_support_ticket_and_reply', {
    p_ticket_id: ticketId,
    p_status: status || null,
    p_assigned_to: assignedTo || null,
    p_message: message || null,
    p_is_internal: isInternal,
  });
  if (error) throw error;
  return data;
}
