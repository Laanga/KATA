/** Dirección pública de Kata, sin barra final. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://kata.laanga.xyz').replace(
  /\/$/,
  '',
);

/** La misma dirección como se lee en una imagen o un texto. */
export const SITE_HOST = new URL(SITE_URL).host;

const OLD_HOST = 'katalibrary.vercel.app';
// Enlaces de correo ya enviados: se completan donde se pidieron, porque su cookie está ahí.
const STAYS_ON_OLD_HOST = /^\/(auth\/|reset-password$)/;

/**
 * Dirección nueva de una página abierta en el dominio antiguo, o null si no hay que moverla.
 * `/mcp`, `/.well-known` y `/api` no pasan por aquí: las aplicaciones ya conectadas siguen
 * funcionando con la dirección antigua.
 */
export function movedAddress(host: string | null, path: string, search = ''): string | null {
  if (host !== OLD_HOST || SITE_HOST === OLD_HOST || STAYS_ON_OLD_HOST.test(path)) return null;
  return `${SITE_URL}${path}${search}`;
}
