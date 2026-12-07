import { requireSupabase } from '@/lib/supabaseClient';
import { logActivity } from './auditService';

// ---- ORDERS ----
export async function fetchOrders() {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(id, quantity)')
    .order('placed_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function fetchOrderDetail(id) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('orders')
    .select(
      `
      *,
      order_items(*),
      order_status_history(*, actor:profiles(full_name, email)),
      invoices(*, invoice_items(*)),
      payment_attempts(*),
      payments(*),
      payment_refunds(*)
    `
    )
    .eq('id', id)
    .single();
  if (error) throw error;
  return data;
}

export async function updateOrderStatus({ orderId, toStatus, note, trackingNumber, courierName }) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('update_order_status_with_history', {
    p_order_id: orderId,
    p_to_status: toStatus,
    p_note: note || null,
    p_tracking_number: trackingNumber || null,
    p_courier_name: courierName || null,
  });
  if (error) throw error;
  return data;
}

// ---- CUSTOMERS ----
export async function fetchCustomers() {
  const supabase = requireSupabase();
  const { data: profilesData, error: profErr } = await supabase
    .from('profiles')
    .select('id, email, full_name, phone, is_active, created_at, roles!inner(code, name)')
    .eq('roles.code', 'customer')
    .order('created_at', { ascending: false });
  if (profErr) throw profErr;

  const { data: ordersData, error: ordErr } = await supabase
    .from('orders')
    .select('customer_id, grand_total, order_status');
  if (ordErr) throw ordErr;

  const statsMap = {};
  for (const ord of ordersData || []) {
    if (!ord.customer_id) continue;
    if (!statsMap[ord.customer_id]) {
      statsMap[ord.customer_id] = { orderCount: 0, totalSpent: 0 };
    }
    statsMap[ord.customer_id].orderCount += 1;
    if (!['cancelled', 'refunded'].includes(ord.order_status)) {
      statsMap[ord.customer_id].totalSpent += Number(ord.grand_total || 0);
    }
  }

  return (profilesData || []).map((c) => ({
    ...c,
    order_count: statsMap[c.id]?.orderCount || 0,
    total_spent: statsMap[c.id]?.totalSpent || 0,
  }));
}

export async function fetchCustomerDetail(id) {
  const supabase = requireSupabase();
  const [{ data: profile, error: pErr }, { data: addresses }, { data: orders }] = await Promise.all([
    supabase.from('profiles').select('id, email, full_name, phone, is_active, created_at').eq('id', id).single(),
    supabase.from('customer_addresses').select('*').eq('customer_id', id).order('is_default_shipping', { ascending: false }),
    supabase.from('orders').select('*').eq('customer_id', id).order('placed_at', { ascending: false }),
  ]);
  if (pErr) throw pErr;
  return { profile, addresses: addresses || [], orders: orders || [] };
}

export async function toggleCustomerActive(customerId, email, isActive) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('profiles')
    .update({ is_active: isActive })
    .eq('id', customerId)
    .select()
    .single();
  if (error) throw error;
  await logActivity({
    action: isActive ? 'customer.activated' : 'customer.deactivated',
    entityType: 'customer',
    entityId: customerId,
    summary: `${isActive ? 'Activated' : 'Deactivated'} customer ${email}`,
  });
  return data;
}

// ---- COUPONS ----
export async function fetchCoupons() {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('coupons')
    .select('*, coupon_categories(category_id), coupon_books(book_id), coupon_excluded_books(book_id)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function saveCoupon({ couponData, categoryIds, bookIds, excludedBookIds, id = null }) {
  const supabase = requireSupabase();
  let saved;
  if (id) {
    const { data, error } = await supabase.from('coupons').update(couponData).eq('id', id).select().single();
    if (error) throw error;
    saved = data;
  } else {
    const { data, error } = await supabase.from('coupons').insert(couponData).select().single();
    if (error) throw error;
    saved = data;
  }

  await Promise.all([
    supabase.from('coupon_categories').delete().eq('coupon_id', saved.id),
    supabase.from('coupon_books').delete().eq('coupon_id', saved.id),
    supabase.from('coupon_excluded_books').delete().eq('coupon_id', saved.id),
  ]);

  if (categoryIds?.length) {
    await supabase.from('coupon_categories').insert(categoryIds.map((cid) => ({ coupon_id: saved.id, category_id: cid })));
  }
  if (bookIds?.length) {
    await supabase.from('coupon_books').insert(bookIds.map((bid) => ({ coupon_id: saved.id, book_id: bid })));
  }
  if (excludedBookIds?.length) {
    await supabase
      .from('coupon_excluded_books')
      .insert(excludedBookIds.map((bid) => ({ coupon_id: saved.id, book_id: bid })));
  }

  await logActivity({
    action: id ? 'coupon.updated' : 'coupon.created',
    entityType: 'coupon',
    entityId: saved.id,
    summary: `${id ? 'Updated' : 'Created'} coupon ${saved.code}`,
  });
  return saved;
}

export async function deleteCoupon(id, code) {
  const supabase = requireSupabase();
  const { error } = await supabase.from('coupons').delete().eq('id', id);
  if (error) throw error;
  await logActivity({ action: 'coupon.deleted', entityType: 'coupon', entityId: id, summary: `Deleted coupon ${code}` });
}
