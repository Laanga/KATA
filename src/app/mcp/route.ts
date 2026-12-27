import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { authenticateMcp } from '@/lib/mcp/auth';
import { CORS_HEADERS, mcpEnabled } from '@/lib/mcp/config';
import { createKataServer } from '@/lib/mcp/kataServer';

/** MCP oficial de Kata: cada persona entra con su cuenta. Ver docs/MCP.md */
export const maxDuration = 30;

const MAX_BODY = 100_000;
const notFound = () => new Response('Not found', { status: 404 });

function problem(status: number, code: number, message: string, headers = {}) {
  return Response.json(
    { jsonrpc: '2.0', error: { code, message }, id: null },
    { status, headers: { ...CORS_HEADERS, 'Cache-Control': 'no-store', ...headers } },
  );
}

/** Indica a la aplicación dónde pedir permiso (RFC 9728). */
function unauthorized(request: Request, invalid: boolean) {
  const metadata = `${new URL(request.url).origin}/.well-known/oauth-protected-resource/mcp`;
  return problem(401, -32001, 'Conecta tu cuenta de Kata para continuar', {
    'WWW-Authenticate': `Bearer ${invalid ? 'error="invalid_token", ' : ''}resource_metadata="${metadata}"`,
  });
}

export async function POST(request: Request) {
  if (!mcpEnabled()) return notFound();

  const access = await authenticateMcp(request);
  if (access.status === 'missing' || access.status === 'invalid')
    return unauthorized(request, access.status === 'invalid');
  // Sin 401: volver a pedir permiso no serviría de nada.
  if (access.status === 'forbidden')
    return problem(403, -32004, 'Las conexiones aún no están disponibles para esta cuenta');
  if (access.status === 'limited')
    return problem(429, -32002, 'Demasiadas solicitudes. Inténtalo en un minuto.', {
      'Retry-After': '60',
    });
  if (access.status !== 'ok')
    return problem(503, -32003, 'Kata no está disponible temporalmente', { 'Retry-After': '10' });

  let parsedBody: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) return problem(413, -32600, 'Solicitud demasiado grande');
    parsedBody = JSON.parse(text);
  } catch {
    return problem(400, -32700, 'JSON no válido');
  }
  // Un lote contaría como una sola solicitud en el límite de uso; el protocolo ya no los admite.
  if (Array.isArray(parsedBody)) return problem(400, -32600, 'No se admiten lotes de solicitudes');

  const server = createKataServer({ db: access.db, userId: access.userId });
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  try {
    await server.connect(transport);
    const response = await transport.handleRequest(request, { parsedBody });
    for (const [name, value] of Object.entries(CORS_HEADERS)) response.headers.set(name, value);
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch (error) {
    console.error('[MCP] Error:', error);
    return problem(500, -32603, 'Error interno');
  }
}

/** Sin sesiones ni avisos del servidor: solo se usa POST. */
function onlyPost(request: Request) {
  if (!mcpEnabled()) return notFound();
  if (!request.headers.has('authorization')) return unauthorized(request, false);
  return problem(405, -32000, 'Método no permitido', { Allow: 'POST, OPTIONS' });
}

export { onlyPost as GET, onlyPost as DELETE };

export function OPTIONS() {
  return mcpEnabled() ? new Response(null, { status: 204, headers: CORS_HEADERS }) : notFound();
}
