// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { unstable_doesMiddlewareMatch as matches } from 'next/experimental/testing/server';

const auth = vi.hoisted(() => ({ getClaims: vi.fn(), getUser: vi.fn() }));
vi.mock('@supabase/ssr', () => ({ createServerClient: () => ({ auth }) }));
vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'test');
vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://kata.laanga.xyz');
const { proxy, config } = await import('@/proxy');

const visit = async (path: string) =>
  (await proxy(new NextRequest(`https://kata.test${path}`))).headers.get('location');
const claims = (user_metadata: object) =>
  auth.getClaims.mockResolvedValue({ data: { claims: { sub: 'qa', user_metadata } }, error: null });
const serverUser = (user: object | null) => auth.getUser.mockResolvedValue({ data: { user } });

beforeEach(() => vi.resetAllMocks());
afterEach(() => vi.stubEnv('KATA_MCP', ''));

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

it('moves pages from the old domain before checking the session', async () => {
  const visitOld = async (path: string) =>
    (await proxy(new NextRequest(`https://katalibrary.vercel.app${path}`, OLD_HOST))).headers.get(
      'location',
    );
  const OLD_HOST = { headers: { host: 'katalibrary.vercel.app' } };
  expect(await visitOld('/library?type=movie')).toBe('https://kata.laanga.xyz/library?type=movie');
  expect(auth.getClaims).not.toHaveBeenCalled();
  expect(matches({ config, nextConfig: {}, url: '/mcp' })).toBe(false);
  expect(matches({ config, nextConfig: {}, url: '/api/mcp/x' })).toBe(false);
});

describe('external app connection', () => {
  const consent = '/oauth/consent?authorization_id=abcdef123456';
  const go = (path: string, cookie = '') =>
    proxy(new NextRequest(`https://kata.test${path}`, { headers: { cookie } }));
  const cookie = 'kata-pending-connection=abcdef123456';

  it('stays hidden while the switch is off', async () => {
    auth.getClaims.mockResolvedValue({ data: null, error: null });
    const response = await go(consent);
    expect(response.headers.get('location')).toBe('https://kata.test/');
    expect(response.headers.get('set-cookie')).toBeNull();
    claims({ email_verified: true, username: 'qa' });
    expect((await go('/home', cookie)).headers.get('location')).toBeNull();
  });

  it('resumes the connection after signing in', async () => {
    vi.stubEnv('KATA_MCP', 'on');
    auth.getClaims.mockResolvedValue({ data: null, error: null });
    const login = await go(consent);
    expect(login.headers.get('location')).toBe('https://kata.test/login');
    expect(login.headers.get('set-cookie')).toMatch(
      /kata-pending-connection=abcdef123456.*HttpOnly/i,
    );

    claims({ email_verified: true });
    serverUser({ email_confirmed_at: '2026-01-01', user_metadata: {} });
    expect((await go('/home', cookie)).headers.get('location')).toBe(
      'https://kata.test/choose-username',
    );

    claims({ email_verified: true, username: 'qa' });
    expect((await go('/home', cookie)).headers.get('location')).toBe(`https://kata.test${consent}`);
    const done = await go(consent, cookie);
    expect(done.headers.get('location')).toBeNull();
    expect(done.headers.get('set-cookie')).toMatch(/kata-pending-connection=;/);
  });

  it('ignores ids that are not a plain identifier', async () => {
    vi.stubEnv('KATA_MCP', 'on');
    claims({ email_verified: true, username: 'qa' });
    const response = await go('/home', 'kata-pending-connection=../../otro');
    expect(response.headers.get('location')).toBeNull();
  });

  it('leaves the connector and its metadata out of the web session', () => {
    const match = (url: string) => matches({ config, nextConfig: {}, url });
    expect(match('/mcp')).toBe(false);
    expect(match('/.well-known/oauth-protected-resource/mcp')).toBe(false);
    expect(['/library', '/oauth/consent', '/mcp-otra', '/home'].every(match)).toBe(true);
  });
});
