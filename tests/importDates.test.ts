import { expect, it, vi } from 'vitest';
import type { MediaItem } from '@/types/media';

const rpc = vi.hoisted(() => vi.fn(async () => ({ data: 1, error: null })));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ rpc }) }));
const { mediaDb } = await import('@/lib/supabase/database');
const { dbRowToMediaItem } = await import('@/types/supabase');

it('does not turn «No me acuerdo» into today when restoring', async () => {
  const item: MediaItem = {
    id: 'a',
    title: 'Dark',
    type: 'SERIES',
    status: 'COMPLETED',
    rating: 5,
    coverUrl: '',
    createdAt: '2025-01-01T00:00:00Z',
  };
  const pending: MediaItem = { ...item, id: 'b', title: 'Lost', status: 'WANT_TO_WATCH' };
  await mediaDb.import({ version: 1, items: [item, pending] });
  const [, { payload }] = rpc.mock.calls[0] as unknown as [
    string,
    { payload: { items: { completedAt?: string }[] } },
  ];
  const sent = payload.items[0].completedAt!;
  expect(sent).toBeTruthy();
  expect(payload.items[1].completedAt).toBeUndefined();
  // Postgres la devuelve con otro formato.
  const row = { completed_at: sent.replace('.000Z', '+00:00'), metadata: {}, status: 'COMPLETED' };
  expect(
    dbRowToMediaItem(row as unknown as Parameters<typeof dbRowToMediaItem>[0]).completedAt,
  ).toBeUndefined();
});
