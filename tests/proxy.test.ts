// @vitest-environment node
import { beforeEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const auth = vi.hoisted(() => ({ getClaims: vi.fn(), getUser: vi.fn() }));
vi.mock('@supabase/ssr', () => ({ createServerClient: () => ({ auth }) }));
vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'test');
const { proxy } = await import('@/proxy');

const visit = async (path: string) =>
  (await proxy(new NextRequest(`https://kata.test${path}`))).headers.get('location');
const claims = (user_metadata: object) =>
  auth.getClaims.mockResolvedValue({ data: { claims: { sub: 'qa', user_metadata } }, error: null });
const serverUser = (user: object | null) => auth.getUser.mockResolvedValue({ data: { user } });

beforeEach(() => vi.resetAllMocks());

it('sends visitors without a valid token to the landing page', async () => {
  auth.getClaims.mockResolvedValue({ data: null, error: new Error('invalid signature') });
  expect(await visit('/library')).toBe('https://kata.test/');
  expect(await visit('/login')).toBeNull();
  expect(auth.getUser).not.toHaveBeenCalled();
});
it('lets a complete account through without calling Supabase Auth', async () => {
  claims({ email_verified: true, username: 'qa' });
  expect(await visit('/library')).toBeNull();
  expect(await visit('/login')).toBe('https://kata.test/home');
  expect(auth.getUser).not.toHaveBeenCalled();
});
it('asks the server when the token predates choosing a username', async () => {
  claims({ email_verified: true });
  serverUser({ email_confirmed_at: '2026-01-01', user_metadata: { username: 'qa' } });
  expect(await visit('/home')).toBeNull();
  serverUser({ email_confirmed_at: '2026-01-01', user_metadata: {} });
  expect(await visit('/home')).toBe('https://kata.test/choose-username');
  serverUser({ email_confirmed_at: null, user_metadata: { username: 'qa' } });
  expect(await visit('/home')).toBe('https://kata.test/verify-email');
  serverUser(null);
  expect(await visit('/home')).toBe('https://kata.test/');
});
