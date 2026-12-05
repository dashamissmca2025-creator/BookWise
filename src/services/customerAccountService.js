import { requireSupabase } from '@/lib/supabaseClient';
import { getEffectivePriceInfo, getVariantAvailableStock } from './storefrontService';

// ---- PROFILE ----
export async function updateCustomerProfile({ userId, fullName, phone }) {
  const client = requireSupabase();
  const { data, error } = await client
    .from('profiles')
    .update({
      full_name: fullName.trim(),
      phone: phone?.trim() || null,
    })
    .eq('id', userId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

// ---- ADDRESSES ----
export async function fetchCustomerAddresses(userId) {
  const client = requireSupabase();
  const { data, error } = await client
    .from('customer_addresses')
    .select('*')
    .eq('customer_id', userId)
    .order('is_default_shipping', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function saveCustomerAddress({ userId, addressId = null, payload }) {
  const client = requireSupabase();
  if (payload.is_default_shipping) {
    await client
      .from('customer_addresses')
      .update({ is_default_shipping: false })
      .eq('customer_id', userId);
  }
  if (payload.is_default_billing) {
    await client
      .from('customer_addresses')
      .update({ is_default_billing: false })
      .eq('customer_id', userId);
  }

  if (addressId) {
    const { data, error } = await client
      .from('customer_addresses')
      .update(payload)
      .eq('id', addressId)
      .eq('customer_id', userId)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  const { data, error } = await client
    .from('customer_addresses')
    .insert({ ...payload, customer_id: userId })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteCustomerAddress(userId, addressId) {
  const client = requireSupabase();
  const { error } = await client
    .from('customer_addresses')
    .delete()
    .eq('id', addressId)
    .eq('customer_id', userId);
  if (error) throw error;
}

// ---- PERSISTENT CART ----
export async function getOrCreateCartId(userId) {
  const client = requireSupabase();
  const { data: existing, error: selErr } = await client
    .from('carts')
    .select('id')
    .eq('customer_id', userId)
    .maybeSingle();
  if (selErr) throw selErr;
  if (existing) return existing.id;

  const { data: created, error: insErr } = await client
    .from('carts')
    .insert({ customer_id: userId })
    .select('id')
    .single();
  if (insErr) throw insErr;
  return created.id;
}

export async function fetchAuthenticatedCart(userId) {
  const client = requireSupabase();
  const { data: cart } = await client
    .from('carts')
    .select('id')
    .eq('customer_id', userId)
    .maybeSingle();

  if (!cart) return { cartId: null, items: [] };

  const { data: items, error } = await client
    .from('cart_items')
    .select(
      `
      id, cart_id, book_id, variant_id, quantity, created_at,
      book:books(
        id, title, slug, status,
        book_authors(display_order, author:authors(name)),
        book_images(bucket_name, storage_path, is_primary, sort_order)
      ),
      variant:book_variants(
        id, variant_title, format, edition, sku, isbn_13, mrp, selling_price,
        discount_valid_from, discount_valid_until, is_active,
        inventory(stock_quantity, reserved_quantity)
      )
    `
    )
    .eq('cart_id', cart.id)
    .order('created_at', { ascending: true });

  if (error) throw error;

  const mapped = (items || []).map((row) => normalizeCartRow(row));
  return { cartId: cart.id, items: mapped };
}

export async function hydrateGuestCartItems(guestEntries) {
  if (!guestEntries?.length) return [];
  const client = requireSupabase();
  const variantIds = [...new Set(guestEntries.map((g) => g.variantId).filter(Boolean))];
  if (!variantIds.length) return [];

  const { data: variants, error } = await client
    .from('book_variants')
    .select(
      `
      id, book_id, variant_title, format, edition, sku, isbn_13, mrp, selling_price,
      discount_valid_from, discount_valid_until, is_active,
      inventory(stock_quantity, reserved_quantity),
      book:books(
        id, title, slug, status,
        book_authors(display_order, author:authors(name)),
        book_images(bucket_name, storage_path, is_primary, sort_order)
      )
    `
    )
    .in('id', variantIds);

  if (error) throw error;
  const varMap = new Map((variants || []).map((v) => [v.id, v]));

  return guestEntries
    .map((entry) => {
      const variant = varMap.get(entry.variantId);
      if (!variant || !variant.book) return null;
      return normalizeCartRow({
        id: `guest-${entry.variantId}`,
        book_id: variant.book.id,
        variant_id: variant.id,
        quantity: entry.quantity,
        book: variant.book,
        variant,
      });
    })
    .filter(Boolean);
}

function normalizeCartRow(row) {
  const book = row.book || {};
  const variant = row.variant || {};
  const pricing = getEffectivePriceInfo(variant);
  const availableStock = getVariantAvailableStock(variant);
  const isAvailable = book.status === 'published' && variant.is_active !== false && availableStock > 0;
  const images = [...(book.book_images || [])].sort((a, b) => a.sort_order - b.sort_order);
  const primaryImage = images.find((i) => i.is_primary) || images[0] || null;
  const authorNames = [...(book.book_authors || [])]
    .sort((a, b) => a.display_order - b.display_order)
    .map((ba) => ba.author?.name)
    .filter(Boolean)
    .join(', ');

  return {
    id: row.id,
    bookId: row.book_id,
    variantId: row.variant_id,
    quantity: Number(row.quantity || 1),
    title: book.title || 'Book',
    slug: book.slug,
    authorNames,
    primaryImage,
    variantLabel: variant.variant_title || variant.format,
    format: variant.format,
    edition: variant.edition,
    sku: variant.sku,
    unitMrp: pricing.mrp,
    unitPrice: pricing.effectivePrice,
    hasDiscount: pricing.hasDiscount,
    availableStock,
    isAvailable,
    exceedsStock: Number(row.quantity || 1) > availableStock,
    lineTotal: Number((pricing.effectivePrice * Number(row.quantity || 1)).toFixed(2)),
  };
}

export async function upsertAuthenticatedCartItem({ userId, bookId, variantId, deltaQuantity, exactQuantity }) {
  const client = requireSupabase();
  const cartId = await getOrCreateCartId(userId);

  const { data: existing } = await client
    .from('cart_items')
    .select('id, quantity')
    .eq('cart_id', cartId)
    .eq('variant_id', variantId)
    .maybeSingle();

  const nextQty =
    exactQuantity !== undefined
      ? Number(exactQuantity)
      : Number(existing?.quantity || 0) + Number(deltaQuantity || 1);

  if (nextQty <= 0) {
    if (existing) {
      await client.from('cart_items').delete().eq('id', existing.id);
    }
    return;
  }

  if (existing) {
    const { error } = await client.from('cart_items').update({ quantity: nextQty }).eq('id', existing.id);
    if (error) throw error;
  } else {
    const { error } = await client.from('cart_items').insert({
      cart_id: cartId,
      book_id: bookId,
      variant_id: variantId,
      quantity: nextQty,
    });
    if (error) throw error;
  }
}

export async function removeAuthenticatedCartItem(userId, variantId) {
  const client = requireSupabase();
  const { data: cart } = await client.from('carts').select('id').eq('customer_id', userId).maybeSingle();
  if (!cart) return;
  const { error } = await client
    .from('cart_items')
    .delete()
    .eq('cart_id', cart.id)
    .eq('variant_id', variantId);
  if (error) throw error;
}

// ---- WISHLIST ----
export async function fetchCustomerWishlist(userId) {
  const client = requireSupabase();
  const { data, error } = await client
    .from('wishlists')
    .select(
      `
      id, book_id, created_at,
      book:books(
        id, title, slug, mrp, selling_price, status, format,
        discount_valid_from, discount_valid_until,
        book_authors(display_order, author:authors(name)),
        book_variants(
          id, variant_title, format, edition, mrp, selling_price,
          discount_valid_from, discount_valid_until, is_default, is_active,
          inventory(stock_quantity, reserved_quantity)
        ),
        book_images(bucket_name, storage_path, is_primary, sort_order)
      )
    `
    )
    .eq('customer_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).filter((w) => w.book && w.book.status === 'published');
}

export async function toggleWishlistBook(userId, bookId, currentlySaved) {
  const client = requireSupabase();
  if (currentlySaved) {
    const { error } = await client
      .from('wishlists')
      .delete()
      .eq('customer_id', userId)
      .eq('book_id', bookId);
    if (error) throw error;
    return false;
  }
  const { error } = await client.from('wishlists').upsert(
    { customer_id: userId, book_id: bookId },
    { onConflict: 'customer_id,book_id' }
  );
  if (error) throw error;
  return true;
}

// ---- CHECKOUT & CUSTOMER ORDERS ----
export async function previewCustomerCheckout({ addressId, shippingMethodId, paymentMethod, couponCode }) {
  const client = requireSupabase();
  const { data, error } = await client.rpc('preview_customer_checkout', {
    p_address_id: addressId || null,
    p_shipping_method_id: shippingMethodId || null,
    p_payment_method: paymentMethod || 'cod',
    p_coupon_code: couponCode || null,
  });
  if (error) throw error;
  return data;
}

export async function placeCustomerOrder({
  addressId,
  shippingMethodId,
  paymentMethod,
  couponCode,
  customerNotes,
  idempotencyKey,
}) {
  const client = requireSupabase();
  const { data, error } = await client.rpc('place_customer_order', {
    p_address_id: addressId,
    p_shipping_method_id: shippingMethodId || null,
    p_payment_method: paymentMethod || 'cod',
    p_coupon_code: couponCode || null,
    p_customer_notes: customerNotes || null,
    p_idempotency_key: idempotencyKey || null,
  });
  if (error) throw error;
  return data;
}

export async function fetchCustomerOrders(userId) {
  const client = requireSupabase();
  const { data, error } = await client
    .from('orders')
    .select('*, order_items(id, quantity, title_snapshot)')
    .eq('customer_id', userId)
    .order('placed_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function fetchCustomerOrderDetail(userId, orderId) {
  const client = requireSupabase();
  const { data, error } = await client
    .from('orders')
    .select('*, order_items(*), order_status_history(*), invoices(*, invoice_items(*))')
    .eq('id', orderId)
    .eq('customer_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchCustomerReviews(userId) {
  const client = requireSupabase();
  const { data, error } = await client
    .from('reviews')
    .select('*, book:books(id, title, slug)')
    .eq('customer_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}
