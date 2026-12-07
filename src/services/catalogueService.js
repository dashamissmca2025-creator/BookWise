import { requireSupabase } from '@/lib/supabaseClient';
import { logActivity } from './auditService';

// ---- CATEGORIES ----
export async function fetchCategories() {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('display_order', { ascending: true })
    .order('name', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function saveCategory(payload, id = null) {
  const supabase = requireSupabase();
  if (id) {
    const { data, error } = await supabase.from('categories').update(payload).eq('id', id).select().single();
    if (error) throw error;
    await logActivity({
      action: 'category.updated',
      entityType: 'category',
      entityId: data.id,
      summary: `Updated category "${data.name}"`,
    });
    return data;
  }
  const { data, error } = await supabase.from('categories').insert(payload).select().single();
  if (error) throw error;
  await logActivity({
    action: 'category.created',
    entityType: 'category',
    entityId: data.id,
    summary: `Created category "${data.name}"`,
  });
  return data;
}

export async function deleteCategorySafe(id, name) {
  const supabase = requireSupabase();
  const [{ count: bookCount }, { count: subCount }] = await Promise.all([
    supabase
      .from('books')
      .select('id', { count: 'exact', head: true })
      .or(`category_id.eq.${id},subcategory_id.eq.${id}`),
    supabase.from('categories').select('id', { count: 'exact', head: true }).eq('parent_id', id),
  ]);

  if ((bookCount || 0) > 0) {
    throw new Error(`Cannot delete "${name}": ${bookCount} book(s) are assigned to this category. Reassign them first.`);
  }
  if ((subCount || 0) > 0) {
    throw new Error(`Cannot delete "${name}": it has ${subCount} subcategory(ies). Delete or reassign them first.`);
  }

  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (error) throw error;
  await logActivity({
    action: 'category.deleted',
    entityType: 'category',
    entityId: id,
    summary: `Deleted category "${name}"`,
  });
}

// ---- AUTHORS ----
export async function fetchAuthors() {
  const supabase = requireSupabase();
  const { data, error } = await supabase.from('authors').select('*').order('name', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function saveAuthor(payload, id = null) {
  const supabase = requireSupabase();
  if (id) {
    const { data, error } = await supabase.from('authors').update(payload).eq('id', id).select().single();
    if (error) throw error;
    await logActivity({ action: 'author.updated', entityType: 'author', entityId: data.id, summary: `Updated author "${data.name}"` });
    return data;
  }
  const { data, error } = await supabase.from('authors').insert(payload).select().single();
  if (error) throw error;
  await logActivity({ action: 'author.created', entityType: 'author', entityId: data.id, summary: `Created author "${data.name}"` });
  return data;
}

export async function deleteAuthor(id, name) {
  const supabase = requireSupabase();
  const { data: links, error: linkErr } = await supabase
    .from('book_authors')
    .select('book_id, books(title)')
    .eq('author_id', id);
  if (linkErr) throw linkErr;

  if (links && links.length > 0) {
    const titles = links
      .map((l) => l.books?.title)
      .filter(Boolean)
      .slice(0, 3)
      .join(', ');
    throw new Error(
      `Cannot delete "${name}": linked to ${links.length} book(s)${titles ? ` (${titles}${links.length > 3 ? ', ...' : ''})` : ''}. Edit those books to unlink this author first, or deactivate the author instead.`
    );
  }

  const { error } = await supabase.from('authors').delete().eq('id', id);
  if (error) throw error;
  await logActivity({ action: 'author.deleted', entityType: 'author', entityId: id, summary: `Deleted author "${name}"` });
}

// ---- PUBLISHERS ----
export async function fetchPublishers() {
  const supabase = requireSupabase();
  const { data, error } = await supabase.from('publishers').select('*').order('name', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function savePublisher(payload, id = null) {
  const supabase = requireSupabase();
  if (id) {
    const { data, error } = await supabase.from('publishers').update(payload).eq('id', id).select().single();
    if (error) throw error;
    await logActivity({ action: 'publisher.updated', entityType: 'publisher', entityId: data.id, summary: `Updated publisher "${data.name}"` });
    return data;
  }
  const { data, error } = await supabase.from('publishers').insert(payload).select().single();
  if (error) throw error;
  await logActivity({ action: 'publisher.created', entityType: 'publisher', entityId: data.id, summary: `Created publisher "${data.name}"` });
  return data;
}

export async function deletePublisher(id, name) {
  const supabase = requireSupabase();
  const { error } = await supabase.from('publishers').delete().eq('id', id);
  if (error) throw error;
  await logActivity({ action: 'publisher.deleted', entityType: 'publisher', entityId: id, summary: `Deleted publisher "${name}"` });
}

// ---- BOOKS & VARIANTS & IMAGES ----
export async function fetchBooks() {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('books')
    .select(
      `
      *,
      category:categories!books_category_id_fkey(id, name),
      subcategory:categories!books_subcategory_id_fkey(id, name),
      publisher:publishers(id, name, imprint_name),
      book_authors(author_role, display_order, author:authors(id, name)),
      book_variants(id, variant_title, format, edition, sku, isbn_13, mrp, selling_price, is_default, is_active, inventory(stock_quantity, reserved_quantity, low_stock_threshold)),
      book_images(id, bucket_name, storage_path, is_primary, sort_order)
    `
    )
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function fetchBookById(id) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('books')
    .select(
      `
      *,
      category:categories!books_category_id_fkey(id, name),
      subcategory:categories!books_subcategory_id_fkey(id, name),
      publisher:publishers(id, name),
      book_authors(id, author_id, author_role, display_order, author:authors(id, name)),
      book_variants(*, inventory(*)),
      book_images(*)
    `
    )
    .eq('id', id)
    .single();
  if (error) throw error;
  return data;
}

export async function saveBookComplete({ bookId, bookData, authorIds, variants, images, actorId }) {
  const supabase = requireSupabase();

  let savedBook;
  if (bookId) {
    const { data, error } = await supabase
      .from('books')
      .update({ ...bookData, updated_by: actorId })
      .eq('id', bookId)
      .select()
      .single();
    if (error) throw error;
    savedBook = data;
  } else {
    const { data, error } = await supabase
      .from('books')
      .insert({ ...bookData, created_by: actorId, updated_by: actorId })
      .select()
      .single();
    if (error) throw error;
    savedBook = data;
  }

  // Sync authors M:N
  await supabase.from('book_authors').delete().eq('book_id', savedBook.id);
  if (authorIds?.length) {
    const rows = authorIds.map((authorId, index) => ({
      book_id: savedBook.id,
      author_id: authorId,
      author_role: 'Author',
      display_order: index,
    }));
    const { error: authErr } = await supabase.from('book_authors').insert(rows);
    if (authErr) throw authErr;
  }

  // Sync variants & ensure each variant has an inventory row
  for (const v of variants) {
    const variantPayload = {
      book_id: savedBook.id,
      variant_title: v.variant_title || `${v.format} ${v.edition || ''}`.trim(),
      format: v.format,
      edition: v.edition || null,
      language: v.language || savedBook.language,
      isbn_10: v.isbn_10 || null,
      isbn_13: v.isbn_13 || null,
      sku: v.sku,
      mrp: Number(v.mrp || 0),
      selling_price: Number(v.selling_price || 0),
      discount_amount: Number(v.discount_amount || 0),
      discount_percentage: Number(v.discount_percentage || 0),
      weight_grams: v.weight_grams ? Number(v.weight_grams) : null,
      tax_category_id: v.tax_category_id || null,
      hsn_code: v.hsn_code?.trim() || null,
      is_default: Boolean(v.is_default),
      is_active: v.is_active !== false,
    };

    if (v.id) {
      const { error: varErr } = await supabase.from('book_variants').update(variantPayload).eq('id', v.id);
      if (varErr) throw varErr;
      if (v.low_stock_threshold !== undefined) {
        await supabase
          .from('inventory')
          .update({ low_stock_threshold: Number(v.low_stock_threshold || 5), updated_by: actorId })
          .eq('variant_id', v.id);
      }
    } else {
      const { data: createdVar, error: varErr } = await supabase
        .from('book_variants')
        .insert(variantPayload)
        .select()
        .single();
      if (varErr) throw varErr;

      const initialQty = Math.max(0, Number(v.initial_stock || 0));
      const { error: invErr } = await supabase.from('inventory').insert({
        book_id: savedBook.id,
        variant_id: createdVar.id,
        stock_quantity: initialQty,
        reserved_quantity: 0,
        low_stock_threshold: Math.max(0, Number(v.low_stock_threshold ?? 5)),
        updated_by: actorId,
      });
      if (invErr) throw invErr;

      if (initialQty > 0) {
        await supabase.from('stock_movements').insert({
          book_id: savedBook.id,
          variant_id: createdVar.id,
          previous_quantity: 0,
          quantity_changed: initialQty,
          new_quantity: initialQty,
          movement_type: 'opening',
          reason: 'Initial stock upon variant creation',
          reference_type: 'book_creation',
          performed_by: actorId,
        });
      }
    }
  }

  // Sync book images
  await supabase.from('book_images').delete().eq('book_id', savedBook.id);
  if (images?.length) {
    const imgRows = images.map((img, idx) => ({
      book_id: savedBook.id,
      bucket_name: img.bucket_name || 'book-covers',
      storage_path: img.storage_path,
      alt_text: img.alt_text || savedBook.title,
      sort_order: idx,
      is_primary: Boolean(img.is_primary) || (idx === 0 && !images.some((i) => i.is_primary)),
    }));
    const { error: imgErr } = await supabase.from('book_images').insert(imgRows);
    if (imgErr) throw imgErr;
  }

  await logActivity({
    action: bookId ? 'book.updated' : 'book.created',
    entityType: 'book',
    entityId: savedBook.id,
    summary: `${bookId ? 'Updated' : 'Created'} book "${savedBook.title}"`,
    metadata: { status: savedBook.status, selling_price: savedBook.selling_price },
  });

  return savedBook;
}

export async function updateBookStatus(id, title, status, actorId) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('books')
    .update({ status, updated_by: actorId })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  await logActivity({
    action: 'book.status_changed',
    entityType: 'book',
    entityId: id,
    summary: `Changed status of "${title}" to ${status}`,
  });
  return data;
}

export async function deleteBooksPermanently(bookIds) {
  const supabase = requireSupabase();
  if (!Array.isArray(bookIds) || bookIds.length === 0) return 0;

  const { data, error } = await supabase.rpc('delete_books_permanently', {
    p_book_ids: bookIds,
  });

  if (error) {
    if (error.message?.includes('delete_books_permanently')) {
      throw new Error(
        'Database function "delete_books_permanently" is not installed yet. Run the provided SQL function in Supabase SQL Editor first.'
      );
    }
    throw error;
  }
  return data ?? 0;
}
