import { requireSupabase } from '@/lib/supabaseClient';

export async function fetchInventoryOverview() {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('inventory')
    .select(
      `
      *,
      book:books(id, title, slug, status, category:categories!books_category_id_fkey(name)),
      variant:book_variants(id, variant_title, format, edition, sku, isbn_13, selling_price, mrp)
    `
    )
    .order('stock_quantity', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function fetchStockMovements(limit = 200) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('stock_movements')
    .select(
      `
      *,
      book:books(id, title),
      variant:book_variants(id, variant_title, sku),
      actor:profiles(full_name, email)
    `
    )
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export async function adjustInventoryStock({ variantId, quantityChanged, movementType, reason }) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('adjust_inventory_stock', {
    p_variant_id: variantId,
    p_quantity_changed: Number(quantityChanged),
    p_movement_type: movementType,
    p_reason: reason,
  });
  if (error) throw error;
  return data;
}

export async function updateLowStockThreshold(inventoryId, threshold) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('inventory')
    .update({ low_stock_threshold: Math.max(0, Number(threshold)) })
    .eq('id', inventoryId)
    .select()
    .single();
  if (error) throw error;
  return data;
}
