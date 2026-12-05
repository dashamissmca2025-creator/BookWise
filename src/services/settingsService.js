import { requireSupabase } from '@/lib/supabaseClient';
import { logActivity } from './auditService';

// ---- GST & TAX ----
export async function fetchTaxConfiguration() {
  const supabase = requireSupabase();
  const [{ data: gstSettings, error: gstErr }, { data: taxCategories, error: tcErr }] = await Promise.all([
    supabase.from('gst_settings').select('*').eq('id', 1).maybeSingle(),
    supabase.from('tax_categories').select('*').order('name', { ascending: true }),
  ]);
  if (gstErr) throw gstErr;
  if (tcErr) throw tcErr;
  return { gstSettings, taxCategories: taxCategories || [] };
}

export async function saveGstSettings(payload, actorId) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('gst_settings')
    .upsert({ id: 1, ...payload, updated_by: actorId })
    .select()
    .single();
  if (error) throw error;
  await logActivity({
    action: 'gst_settings.updated',
    entityType: 'gst_settings',
    entityId: '1',
    summary: 'Updated GST & invoice configuration',
  });
  return data;
}

export async function saveTaxCategory(payload, id = null) {
  const supabase = requireSupabase();
  if (id) {
    const { data, error } = await supabase.from('tax_categories').update(payload).eq('id', id).select().single();
    if (error) throw error;
    await logActivity({ action: 'tax_category.updated', entityType: 'tax_category', entityId: data.id, summary: `Updated tax category "${data.name}"` });
    return data;
  }
  const { data, error } = await supabase.from('tax_categories').insert(payload).select().single();
  if (error) throw error;
  await logActivity({ action: 'tax_category.created', entityType: 'tax_category', entityId: data.id, summary: `Created tax category "${data.name}"` });
  return data;
}

export async function deleteTaxCategory(id, name) {
  const supabase = requireSupabase();
  const { error } = await supabase.from('tax_categories').delete().eq('id', id);
  if (error) throw error;
  await logActivity({ action: 'tax_category.deleted', entityType: 'tax_category', entityId: id, summary: `Deleted tax category "${name}"` });
}

// ---- SHIPPING ----
export async function fetchShippingConfiguration() {
  const supabase = requireSupabase();
  const [{ data: settings, error: sErr }, { data: zones, error: zErr }, { data: methods, error: mErr }] =
    await Promise.all([
      supabase.from('shipping_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('shipping_zones').select('*').order('name', { ascending: true }),
      supabase.from('shipping_methods').select('*, zone:shipping_zones(name)').order('display_order', { ascending: true }),
    ]);
  if (sErr) throw sErr;
  if (zErr) throw zErr;
  if (mErr) throw mErr;
  return { settings, zones: zones || [], methods: methods || [] };
}

export async function saveShippingSettings(payload, actorId) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('shipping_settings')
    .upsert({ id: 1, ...payload, updated_by: actorId })
    .select()
    .single();
  if (error) throw error;
  await logActivity({ action: 'shipping_settings.updated', entityType: 'shipping_settings', entityId: '1', summary: 'Updated shipping settings' });
  return data;
}

export async function saveShippingZone(payload, id = null) {
  const supabase = requireSupabase();
  if (id) {
    const { data, error } = await supabase.from('shipping_zones').update(payload).eq('id', id).select().single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await supabase.from('shipping_zones').insert(payload).select().single();
  if (error) throw error;
  return data;
}

export async function deleteShippingZone(id) {
  const supabase = requireSupabase();
  const { error } = await supabase.from('shipping_zones').delete().eq('id', id);
  if (error) throw error;
}

export async function saveShippingMethod(payload, id = null) {
  const supabase = requireSupabase();
  if (id) {
    const { data, error } = await supabase.from('shipping_methods').update(payload).eq('id', id).select().single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await supabase.from('shipping_methods').insert(payload).select().single();
  if (error) throw error;
  return data;
}

export async function deleteShippingMethod(id) {
  const supabase = requireSupabase();
  const { error } = await supabase.from('shipping_methods').delete().eq('id', id);
  if (error) throw error;
}

// ---- BANNERS & HOMEPAGE CONTENT ----
export async function fetchContentConfiguration() {
  const supabase = requireSupabase();
  const [{ data: banners, error: bErr }, { data: sections, error: sErr }] = await Promise.all([
    supabase.from('banners').select('*').order('display_order', { ascending: true }),
    supabase
      .from('homepage_sections')
      .select('*, homepage_section_books(book_id, display_order), homepage_section_categories(category_id, display_order)')
      .order('display_order', { ascending: true }),
  ]);
  if (bErr) throw bErr;
  if (sErr) throw sErr;
  return { banners: banners || [], sections: sections || [] };
}

export async function saveBanner(payload, id = null, actorId = null) {
  const supabase = requireSupabase();
  if (id) {
    const { data, error } = await supabase.from('banners').update(payload).eq('id', id).select().single();
    if (error) throw error;
    await logActivity({ action: 'banner.updated', entityType: 'banner', entityId: data.id, summary: `Updated banner "${data.title}"` });
    return data;
  }
  const { data, error } = await supabase.from('banners').insert({ ...payload, created_by: actorId }).select().single();
  if (error) throw error;
  await logActivity({ action: 'banner.created', entityType: 'banner', entityId: data.id, summary: `Created banner "${data.title}"` });
  return data;
}

export async function deleteBanner(id, title) {
  const supabase = requireSupabase();
  const { error } = await supabase.from('banners').delete().eq('id', id);
  if (error) throw error;
  await logActivity({ action: 'banner.deleted', entityType: 'banner', entityId: id, summary: `Deleted banner "${title}"` });
}

export async function saveHomepageSection({ sectionData, bookIds, categoryIds, id = null }) {
  const supabase = requireSupabase();
  let saved;
  if (id) {
    const { data, error } = await supabase.from('homepage_sections').update(sectionData).eq('id', id).select().single();
    if (error) throw error;
    saved = data;
  } else {
    const { data, error } = await supabase.from('homepage_sections').insert(sectionData).select().single();
    if (error) throw error;
    saved = data;
  }

  await Promise.all([
    supabase.from('homepage_section_books').delete().eq('section_id', saved.id),
    supabase.from('homepage_section_categories').delete().eq('section_id', saved.id),
  ]);

  if (bookIds?.length) {
    await supabase
      .from('homepage_section_books')
      .insert(bookIds.map((bid, i) => ({ section_id: saved.id, book_id: bid, display_order: i })));
  }
  if (categoryIds?.length) {
    await supabase
      .from('homepage_section_categories')
      .insert(categoryIds.map((cid, i) => ({ section_id: saved.id, category_id: cid, display_order: i })));
  }

  await logActivity({
    action: id ? 'homepage_section.updated' : 'homepage_section.created',
    entityType: 'homepage_section',
    entityId: saved.id,
    summary: `${id ? 'Updated' : 'Created'} homepage section "${saved.title}"`,
  });
  return saved;
}

// ---- WEBSITE SETTINGS ----
export async function fetchWebsiteSettings() {
  const supabase = requireSupabase();
  const { data, error } = await supabase.from('website_settings').select('*').eq('id', 1).maybeSingle();
  if (error) throw error;
  return data;
}

export async function saveWebsiteSettings(payload, actorId) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('website_settings')
    .upsert({ id: 1, ...payload, updated_by: actorId })
    .select()
    .single();
  if (error) throw error;
  await logActivity({
    action: 'website_settings.updated',
    entityType: 'website_settings',
    entityId: '1',
    summary: 'Updated website settings',
  });
  return data;
}
