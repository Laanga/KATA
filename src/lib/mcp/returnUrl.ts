const KNOWN_HOSTS = ['claude.ai', 'claude.com', 'chatgpt.com'];
const isLocal = (host: string) => ['localhost', '127.0.0.1', '[::1]'].includes(host);

/**
 * La dirección de vuelta la registra la propia aplicación: nunca puede ejecutar código ni
 * viajar sin cifrar, salvo a este mismo ordenador. Se admiten esquemas propios (cursor://).
 */
export function isSafeReturnUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:') return true;
    if (url.protocol === 'http:') return isLocal(url.hostname);
    return !['javascript:', 'data:', 'vbscript:', 'file:', 'blob:', 'about:'].includes(
      url.protocol,
    );
  } catch {
    return false;
  }
}

/** A dónde vuelve el permiso, dicho de forma comprobable: el nombre lo elige la aplicación. */
export function describeReturn(value: string): { label: string; known: boolean } {
  const url = new URL(value);
  if (url.protocol === 'http:' || (url.protocol === 'https:' && isLocal(url.hostname)))
    return { label: 'una aplicación de este ordenador', known: false };
  if (url.protocol !== 'https:')
    return { label: `una aplicación instalada (${url.protocol}//)`, known: false };
  return { label: url.hostname, known: KNOWN_HOSTS.includes(url.hostname) };
}
