import { mcpAllowed, mcpEnabled } from '@/lib/mcp/config';
import { createClient } from '@/lib/supabase/server';

/** Indica a Ajustes si esta cuenta puede conectar aplicaciones. Ver docs/MCP.md */
export async function GET() {
  if (!mcpEnabled()) return Response.json({ available: false });
  const { data } = await (await createClient()).auth.getClaims();
  if (!data) return Response.json({ error: 'Inicia sesión' }, { status: 401 });
  return Response.json({ available: mcpAllowed(data.claims.sub) });
}
