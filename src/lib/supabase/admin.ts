import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/types/supabase';

/**
 * Cliente con la clave secreta de Supabase: ignora RLS. Solo para código de servidor
 * que filtra explícitamente por usuario (p. ej. el conector MCP personal).
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Falta NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY');
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type AdminClient = ReturnType<typeof createAdminClient>;
