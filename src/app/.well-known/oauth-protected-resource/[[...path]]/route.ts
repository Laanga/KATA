import { authorizationServer } from '@/lib/mcp/auth';
import { CORS_HEADERS, mcpEnabled } from '@/lib/mcp/config';

/** Metadatos RFC 9728, en la raíz y en /mcp: dónde se pide permiso para usar /mcp. */
export async function GET(request: Request, { params }: { params: Promise<{ path?: string[] }> }) {
  const path = (await params).path?.join('/');
  if (!mcpEnabled() || (path && path !== 'mcp')) return new Response('Not found', { status: 404 });
  return Response.json(
    {
      resource: `${new URL(request.url).origin}/mcp`,
      resource_name: 'Kata',
      authorization_servers: [authorizationServer()],
      scopes_supported: ['email'],
      bearer_methods_supported: ['header'],
    },
    { headers: { ...CORS_HEADERS, 'Cache-Control': 'public, max-age=300' } },
  );
}

export function OPTIONS() {
  return mcpEnabled()
    ? new Response(null, { status: 204, headers: CORS_HEADERS })
    : new Response('Not found', { status: 404 });
}
