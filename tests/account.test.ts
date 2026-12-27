import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  claims: { sub: 'user-1' } as Record<string, unknown> | null,
  user: { id: 'user-1', user_metadata: { username: 'Ana' } } as unknown,
  files: {} as Record<string, { name: string }[]>,
  listError: null as Error | null,
  removed: [] as string[],
  deleted: [] as string[],
}));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getClaims: async () => ({ data: state.claims && { claims: state.claims } }),
      getUser: async () => ({ data: { user: state.user } }),
    },
  }),
}));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    storage: {
      from: () => ({
        list: async (folder: string) => ({
          data: state.files[folder] ?? [],
          error: state.listError,
        }),
        remove: async (paths: string[]) => {
          state.removed.push(...paths);
          return { error: null };
        },
      }),
    },
    auth: {
      admin: {
        deleteUser: async (id: string) => {
          state.deleted.push(id);
          return { error: null };
        },
      },
    },
  }),
}));

const { DELETE } = await import('@/app/api/account/route');
const request = (body: unknown = { username: 'Ana' }) =>
  DELETE(
    new Request('http://kata.test/api/account', { method: 'DELETE', body: JSON.stringify(body) }),
  );

describe('eliminar la cuenta', () => {
  beforeEach(() => {
    Object.assign(state, {
      claims: { sub: 'user-1' },
      user: { id: 'user-1', user_metadata: { username: 'Ana' } },
      files: {},
      listError: null,
      removed: [],
      deleted: [],
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('borra las fotos propias y después el usuario', async () => {
    state.files = {
      'user-1': [{ name: 'a.png' }],
      avatars: [{ name: 'user-1-old.jpg' }, { name: 'user-10-otro.jpg' }],
    };
    expect((await request()).status).toBe(204);
    expect(state.removed).toEqual(['user-1/a.png', 'avatars/user-1-old.jpg']);
    expect(state.deleted).toEqual(['user-1']);
  });

  it('exige sesión y el nombre exacto', async () => {
    expect((await request({ username: 'ana' })).status).toBe(400);
    expect((await request(null)).status).toBe(400);
    state.claims = null;
    expect((await request()).status).toBe(401);
    expect(state.deleted).toEqual([]);
  });

  it('rechaza el token de una aplicación conectada', async () => {
    state.claims = { sub: 'user-1', client_id: 'claude' };
    expect((await request()).status).toBe(403);
    expect(state.deleted).toEqual([]);
  });

  it('no elimina la cuenta si no pudo borrar las fotos', async () => {
    state.listError = new Error('storage');
    expect((await request()).status).toBe(503);
    expect(state.deleted).toEqual([]);
  });
});
