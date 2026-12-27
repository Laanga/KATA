import { expect, it, vi } from 'vitest';
import { collectionsDb } from '@/lib/supabase/collections';

const query: Record<string, unknown> = {};
for (const step of ['insert', 'update', 'eq', 'select']) query[step] = () => query;
query.single = () => Promise.resolve({ data: null, error: { code: '23505' } });

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: {
      getUser: async () => ({ data: { user: { id: 'yo' } } }),
      getSession: async () => ({ data: { session: { user: { id: 'yo' } } } }),
    },
    from: () => query,
  }),
}));

it('explica que el nombre de la colección ya existe, al crear y al renombrar', async () => {
  const message = 'Ya tienes una colección con ese nombre';
  await expect(collectionsDb.create({ name: 'Favoritas' })).rejects.toThrow(message);
  await expect(collectionsDb.update('1', { name: 'Favoritas' })).rejects.toThrow(message);
});
