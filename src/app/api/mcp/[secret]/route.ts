import { timingSafeEqual } from 'node:crypto';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { createKataServer } from '@/lib/mcp/kataServer';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Conector MCP personal (ChatGPT, Claude…). La URL contiene un secreto propio:
 * https://<dominio>/api/mcp/<KATA_MCP_SECRET>. Da acceso a la biblioteca de KATA_MCP_USER_ID.
 * Sin las variables de entorno, la ruta no existe.
 */
export const maxDuration = 30;

type Context = { params: Promise<{ secret: string }> };

function secretMatches(given: string): boolean {
  const expected = process.env.KATA_MCP_SECRET;
  if (!expected || expected.length < 32) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function handle(request: Request, { params }: Context): Promise<Response> {
  const userId = process.env.KATA_MCP_USER_ID;
  if (!userId || !secretMatches((await params).secret)) {
    return new Response('Not found', { status: 404 });
  }

  // Sin sesiones: cada petición crea su servidor, como corresponde a una función serverless.
  const server = createKataServer({ db: createAdminClient(), userId });
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(request);
  } catch (error) {
    console.error('[MCP] Error:', error);
    return Response.json(
      { jsonrpc: '2.0', error: { code: -32603, message: 'Internal error' }, id: null },
      { status: 500 },
    );
  }
}

export { handle as GET, handle as POST, handle as DELETE };
