import { requireSupabase } from '@/lib/supabaseClient';

export async function logActivity({ action, entityType, entityId, summary, metadata = {} }) {
  try {
    const supabase = requireSupabase();
    await supabase.rpc('log_admin_activity', {
      p_action: action,
      p_entity_type: entityType,
      p_entity_id: entityId ? String(entityId) : null,
      p_summary: summary,
      p_metadata: metadata,
    });
  } catch {
    // Non-blocking audit logging fallback; primary mutation errors surface normally
  }
}
