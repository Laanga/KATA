/**
 * Interruptor del MCP oficial. Mientras no valga `on`, /mcp y la pantalla de permiso no existen
 * y la interfaz no menciona las conexiones.
 */
export const mcpEnabled = () => process.env.NEXT_PUBLIC_KATA_MCP === 'on';

/** Identificador del intento de conexión que crea Supabase. Se usa en rutas: solo este formato. */
export const isAuthorizationId = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{8,128}$/.test(value);

/** Recuerda la conexión a medias mientras la persona inicia sesión o crea su cuenta. */
export const PENDING_CONNECTION_COOKIE = 'kata-pending-connection';

export const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers':
    'Authorization, Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID',
  'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id',
};
