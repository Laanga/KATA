import { createClient, isAuthRetryableFetchError } from '@supabase/supabase-js';
import { mcpAllowed } from '@/lib/mcp/config';
import type { Database } from '@/types/supabase';

const supabaseUrl = () => process.env.NEXT_PUBLIC_SUPABASE_URL!.replace(/\/$/, '');
const publicKey = () =>
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const authorizationServer = () => `${supabaseUrl()}/auth/v1`;

export type McpAccess =
  | { status: 'ok'; userId: string; db: ReturnType<typeof createUserClient> }
  | { status: 'missing' | 'invalid' | 'forbidden' | 'limited' | 'unavailable' };

/** Cliente con el token de la persona: Supabase aplica RLS como si fuera ella. */
function createUserClient(token: string) {
  return createClient<Database>(supabaseUrl(), publicKey(), { accessToken: async () => token });
}

/**
 * Acepta solo tokens emitidos por el servidor OAuth de Kata a una aplicación externa. Supabase
 * no escribe el recurso en `aud`; `client_id` es lo que distingue estos tokens de una sesión web.
 */
export async function authenticateMcp(request: Request): Promise<McpAccess> {
  const token = /^Bearer ([^\s]+)$/i.exec(request.headers.get('authorization') ?? '')?.[1];
  if (!token) return { status: 'missing' };
  try {
    const verifier = createClient(supabaseUrl(), publicKey(), {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data, error } = await verifier.auth.getClaims(token);
    if (error && isAuthRetryableFetchError(error)) return { status: 'unavailable' };
    const claims = data?.claims;
    if (
      !claims ||
      claims.iss !== authorizationServer() ||
      claims.role !== 'authenticated' ||
      typeof claims.client_id !== 'string' ||
      !claims.client_id
    )
      return { status: 'invalid' };
    if (!mcpAllowed(claims.sub)) return { status: 'forbidden' };

    const db = createUserClient(token);
    const { data: access, error: accessError } = await db.rpc('mcp_access');
    if (accessError) {
      console.error('[MCP] No se pudo comprobar el acceso:', accessError.code);
      return { status: 'unavailable' };
    }
    if (access === 'limited') return { status: 'limited' };
    if (access !== 'ok') return { status: 'invalid' };
    return { status: 'ok', userId: claims.sub, db };
  } catch (error) {
    console.error('[MCP] Error al validar el acceso:', error instanceof Error ? error.name : '');
    return { status: 'unavailable' };
  }
}
