import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { ConnectedApps } from '@/components/ConnectedApps';
import { GET } from '@/app/api/connected-apps/route';

const USER = '11111111-1111-4111-8111-111111111111';
const auth = vi.hoisted(() => ({ getClaims: vi.fn(), oauth: { listGrants: vi.fn() } }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth }) }));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth }) }));

beforeEach(() => {
  vi.resetAllMocks();
  auth.getClaims.mockResolvedValue({ data: { claims: { sub: USER } }, error: null });
  auth.oauth.listGrants.mockResolvedValue({ data: [], error: null });
  vi.stubGlobal(
    'fetch',
    vi.fn(() => GET()),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const available = async () => (await (await GET()).json()).available;

it('tells each account whether it can connect apps', async () => {
  vi.stubEnv('KATA_MCP', '');
  vi.stubEnv('KATA_MCP_TESTERS', USER);
  expect(await available()).toBe(false);
  expect(auth.getClaims).not.toHaveBeenCalled();
  vi.stubEnv('KATA_MCP', 'test');
  expect(await available()).toBe(true);
  vi.stubEnv('KATA_MCP_TESTERS', '');
  expect(await available()).toBe(false);
  vi.stubEnv('KATA_MCP', 'on');
  expect(await available()).toBe(true);
  auth.getClaims.mockResolvedValue({ data: null, error: null });
  expect((await GET()).status).toBe(401);
});

it('shows the section to a test account', async () => {
  vi.stubEnv('KATA_MCP', 'test');
  vi.stubEnv('KATA_MCP_TESTERS', USER);
  render(<ConnectedApps />);
  expect(await screen.findByText('Aplicaciones conectadas')).toBeInTheDocument();
  expect(await screen.findByText(/no hay ninguna aplicación conectada/)).toBeInTheDocument();
});

it('shows nothing to other accounts or when the check fails', async () => {
  vi.stubEnv('KATA_MCP', 'test');
  const { container, unmount } = render(<ConnectedApps />);
  await waitFor(() => expect(fetch).toHaveBeenCalled());
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(container).toBeEmptyDOMElement();
  unmount();
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
  const failed = render(<ConnectedApps />);
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(failed.container).toBeEmptyDOMElement();
  expect(auth.oauth.listGrants).not.toHaveBeenCalled();
});
