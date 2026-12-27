import { afterEach, describe, expect, it, vi } from 'vitest';

async function load(siteUrl: string) {
  vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', siteUrl);
  return import('@/lib/utils/site');
}

afterEach(() => vi.unstubAllEnvs());

describe('dirección pública', () => {
  const OLD = 'katalibrary.vercel.app';

  it('lleva las páginas del dominio antiguo al nuevo con su ruta y sus parámetros', async () => {
    const { movedAddress, SITE_HOST } = await load('https://kata.laanga.xyz/');
    expect(SITE_HOST).toBe('kata.laanga.xyz');
    expect(movedAddress(OLD, '/')).toBe('https://kata.laanga.xyz/');
    expect(movedAddress(OLD, '/oauth/consent', '?authorization_id=a1')).toBe(
      'https://kata.laanga.xyz/oauth/consent?authorization_id=a1',
    );
  });

  it('no mueve el dominio nuevo, las vistas previas ni los enlaces de correo pendientes', async () => {
    const { movedAddress } = await load('https://kata.laanga.xyz');
    for (const host of ['kata.laanga.xyz', 'kata-git-rama.vercel.app', 'localhost:3000', null])
      expect(movedAddress(host, '/home')).toBeNull();
    expect(movedAddress(OLD, '/auth/callback', '?code=x')).toBeNull();
    expect(movedAddress(OLD, '/reset-password')).toBeNull();
  });

  it('no redirige en bucle si la dirección configurada sigue siendo la antigua', async () => {
    const { movedAddress } = await load(`https://${OLD}`);
    expect(movedAddress(OLD, '/home')).toBeNull();
  });
});
