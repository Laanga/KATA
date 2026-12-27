// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';

const user = { email_confirmed_at: '2026-01-01', user_metadata: { username: 'qa' } };
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { exchangeCodeForSession: async () => ({ data: { user }, error: null }) },
  }),
}));
const { GET } = await import('@/app/auth/callback/route');
afterEach(() => vi.unstubAllEnvs());
const go = async (url: string) => (await GET(new Request(url))).headers.get('location');

it('stays on the address that holds the new session', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://kata.laanga.xyz');
  expect(await go('https://kata.laanga.xyz/auth/callback?code=x')).toBe(
    'https://kata.laanga.xyz/home',
  );
  expect(await go('https://previa.vercel.app/auth/callback?code=x')).toBe(
    'https://previa.vercel.app/home',
  );
  expect(await go('https://katalibrary.vercel.app/auth/callback?code=x&type=recovery')).toBe(
    'https://katalibrary.vercel.app/reset-password',
  );
});

it('never leaves the site', async () => {
  for (const next of ['//evil.example', 'https://evil.example', '/\\evil.example'])
    expect(
      await go(`https://kata.laanga.xyz/auth/callback?code=x&next=${encodeURIComponent(next)}`),
    ).toBe('https://kata.laanga.xyz/home');
});
