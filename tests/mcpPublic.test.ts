// @vitest-environment node
import { webcrypto } from 'node:crypto';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { describeReturn, isSafeReturnUrl } from '@/lib/mcp/returnUrl';

vi.mock('@/lib/api/catalog', () => ({ searchCatalog: vi.fn(async () => []) }));
const { POST, GET, OPTIONS } = await import('@/app/mcp/route');
const metadata = await import('@/app/.well-known/oauth-protected-resource/[[...path]]/route');

const SUPABASE = 'https://qa.supabase.co';
const USER = '11111111-1111-4111-8111-111111111111';
const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
let keys: webcrypto.CryptoKeyPair;
let otherKeys: webcrypto.CryptoKeyPair;

async function sign(claims: object = {}, pair = keys) {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    sub: USER,
    aud: 'authenticated',
    role: 'authenticated',
    iss: `${SUPABASE}/auth/v1`,
    iat: now,
    exp: now + 600,
    client_id: 'app',
    session_id: 's',
    ...claims,
  };
  const content = `${encode({ alg: 'ES256', typ: 'JWT', kid: 'qa' })}.${encode(payload)}`;
  const signature = await webcrypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    pair.privateKey,
    Buffer.from(content),
  );
  return `${content}.${Buffer.from(signature).toString('base64url')}`;
}

/** Supabase simulado en la red: el código que valida firma y permisos es el real. */
let access: string | null;
const seen: { path: string; authorization: string | null }[] = [];
beforeAll(async () => {
  const algorithm = { name: 'ECDSA', namedCurve: 'P-256' };
  keys = await webcrypto.subtle.generateKey(algorithm, true, ['sign', 'verify']);
  otherKeys = await webcrypto.subtle.generateKey(algorithm, true, ['sign', 'verify']);
});
beforeEach(async () => {
  access = 'ok';
  seen.length = 0;
  vi.stubEnv('KATA_MCP', 'on');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', SUPABASE);
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'publica');
  const jwk = await webcrypto.subtle.exportKey('jwk', keys.publicKey);
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input);
    seen.push({
      path: url.pathname,
      authorization: new Headers(init?.headers).get('authorization'),
    });
    if (url.pathname.endsWith('/jwks.json'))
      return Response.json({ keys: [{ ...jwk, kid: 'qa', alg: 'ES256', use: 'sig' }] });
    if (url.pathname.endsWith('/rpc/mcp_access'))
      return access
        ? Response.json(access)
        : Response.json({ code: 'PGRST202', message: 'no existe' }, { status: 404 });
    return Response.json([]);
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const post = (token?: string, body: unknown = { jsonrpc: '2.0', id: 1, method: 'tools/list' }) =>
  POST(
    new Request('https://kata.test/mcp', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        ...(token && { authorization: `Bearer ${token}` }),
      },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  );
const discover = (path?: string[]) =>
  metadata.GET(new Request('https://kata.test/.well-known/oauth-protected-resource'), {
    params: Promise.resolve({ path }),
  });

it('does not exist while the switch is off', async () => {
  vi.stubEnv('KATA_MCP', '');
  const statuses = [
    await post(await sign()),
    GET(new Request('https://kata.test/mcp')),
    OPTIONS(),
    await discover(),
  ].map((r) => r.status);
  expect(statuses).toEqual([404, 404, 404, 404]);
});

it('tells apps where to ask for permission', async () => {
  const response = await post();
  expect(response.status).toBe(401);
  expect(response.headers.get('www-authenticate')).toBe(
    'Bearer resource_metadata="https://kata.test/.well-known/oauth-protected-resource/mcp"',
  );
  for (const path of [undefined, ['mcp']])
    expect(await (await discover(path)).json()).toMatchObject({
      resource: 'https://kata.test/mcp',
      authorization_servers: [`${SUPABASE}/auth/v1`],
    });
  expect((await discover(['otra'])).status).toBe(404);
});

it('is limited to the test accounts until it opens to everyone', async () => {
  vi.stubEnv('KATA_MCP', 'test');
  vi.stubEnv('KATA_MCP_TESTERS', `22222222-2222-4222-8222-222222222222, ${USER.toUpperCase()}`);
  expect((await post(await sign())).status).toBe(200);
  expect((await post()).status).toBe(401);
  seen.length = 0;
  for (const testers of ['22222222-2222-4222-8222-222222222222', USER.slice(0, 8), '']) {
    vi.stubEnv('KATA_MCP_TESTERS', testers);
    const response = await post(await sign());
    expect(response.status).toBe(403);
    expect(response.headers.get('www-authenticate')).toBeNull();
  }
  expect(seen.some((r) => r.path.startsWith('/rest/'))).toBe(false);
});

it('works with the permissions of the person who connected', async () => {
  const token = await sign();
  const response = await post(token);
  expect(response.status).toBe(200);
  expect((await response.json()).result.tools).toHaveLength(8);
  await post(token, {
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: { name: 'kata_profile', arguments: {} },
  });
  const data = seen.filter((r) => r.path.startsWith('/rest/'));
  expect(data.some((r) => r.path.endsWith('/media_items'))).toBe(true);
  expect(data.every((r) => r.authorization === `Bearer ${token}`)).toBe(true);
});

it('rejects web sessions, expired, foreign, forged and revoked tokens', async () => {
  const past = Math.floor(Date.now() / 1000) - 10;
  const tokens = [
    await sign({ client_id: undefined }),
    await sign({ exp: past }),
    await sign({ iss: 'https://otro.supabase.co/auth/v1' }),
    await sign({ role: 'service_role' }),
    await sign({}, otherKeys),
    'no-es-un-token',
  ];
  for (const token of tokens) {
    const response = await post(token);
    expect(response.status).toBe(401);
    expect(response.headers.get('www-authenticate')).toContain('error="invalid_token"');
  }
  expect(seen.some((r) => r.path.startsWith('/rest/'))).toBe(false);
  access = 'revoked';
  expect((await post(await sign())).status).toBe(401);
});

it('limits use and does not ask to reconnect when Kata is down', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  access = 'limited';
  expect((await post(await sign())).status).toBe(429);
  access = null;
  expect((await post(await sign())).status).toBe(503);
});

it('rejects batches, invalid JSON, huge bodies and other methods', async () => {
  const token = await sign();
  expect((await post(token, [{ jsonrpc: '2.0', id: 1, method: 'ping' }])).status).toBe(400);
  expect((await post(token, '{')).status).toBe(400);
  expect((await post(token, { relleno: 'x'.repeat(100_001) })).status).toBe(413);
  const get = (headers = {}) => GET(new Request('https://kata.test/mcp', { headers })).status;
  expect([get(), get({ authorization: `Bearer ${token}` })]).toEqual([401, 405]);
});

it('only returns to safe addresses and flags unknown ones', () => {
  expect(
    ['https://claude.ai/x', 'http://localhost:9/cb', 'http://127.0.0.1:9', 'cursor://x'].every(
      isSafeReturnUrl,
    ),
  ).toBe(true);
  expect(
    ['javascript:alert(1)', 'data:text/html,x', 'http://claude.ai', 'nada'].some(isSafeReturnUrl),
  ).toBe(false);
  expect(describeReturn('https://claude.ai/api/mcp/auth_callback')).toEqual({
    label: 'claude.ai',
    known: true,
  });
  expect(describeReturn('https://claude.ai.malo.com/x').known).toBe(false);
});
