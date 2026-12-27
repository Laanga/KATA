/**
 * Interruptor del MCP oficial, solo de servidor. `on` lo abre a todas las cuentas y `test` solo a
 * las de KATA_MCP_TESTERS. Con cualquier otro valor, /mcp y la pantalla de permiso no existen.
 */
export const mcpEnabled = () => process.env.KATA_MCP === 'on' || process.env.KATA_MCP === 'test';

/**
 * Si una cuenta puede conectar aplicaciones y ver la opción en Ajustes. KATA_MCP_TESTERS lleva
 * identificadores (UUID) y no nombres de usuario, que cada persona puede cambiar.
 */
export function mcpAllowed(userId: string): boolean {
  if (process.env.KATA_MCP === 'on') return true;
  if (process.env.KATA_MCP !== 'test') return false;
  const testers = (process.env.KATA_MCP_TESTERS ?? '').toLowerCase().split(/[\s,]+/);
  return !!userId && testers.includes(userId.toLowerCase());
}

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

/** Abierto a cualquiera: solo entonces la portada y la ayuda lo enseñan. */
export const mcpPublic = () => process.env.KATA_MCP === 'on';
