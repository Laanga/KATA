// @vitest-environment node
import { randomUUID } from 'node:crypto';
import { beforeEach, expect, it, vi } from 'vitest';

type Row = Record<string, unknown>;
const USER = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const SECRET = 'x'.repeat(40);

/** Imitación mínima del cliente de Supabase sobre tablas en memoria. */
const db = vi.hoisted(() => {
  const tables: Record<string, Row[]> = {};
  class Query {
    private filters: ((r: Row) => boolean)[] = [];
    private op: 'select' | 'insert' | 'update' | 'delete' = 'select';
    private payload?: Row;
    private window?: [number, number];
    private mode: 'many' | 'single' | 'maybe' = 'many';
    constructor(private table: string) {}
    select() {
      return this;
    }
    insert(p: Row) {
      this.op = 'insert';
      this.payload = p;
      return this;
    }
    update(p: Row) {
      this.op = 'update';
      this.payload = p;
      return this;
    }
    delete() {
      this.op = 'delete';
      return this;
    }
    eq(c: string, v: unknown) {
      this.filters.push((r) => r[c] === v);
      return this;
    }
    in(c: string, vs: unknown[]) {
      this.filters.push((r) => vs.includes(r[c]));
      return this;
    }
    order() {
      return this;
    }
    range(a: number, b: number) {
      this.window = [a, b];
      return this;
    }
    single() {
      this.mode = 'single';
      return this.run();
    }
    maybeSingle() {
      this.mode = 'maybe';
      return this.run();
    }
    then(ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) {
      return this.run().then(ok, ko);
    }
    private async run() {
      const rows = (tables[this.table] ??= []);
      let out: Row[];
      if (this.op === 'insert') {
        const row: Row = {
          id: randomUUID(),
          created_at: new Date().toISOString(),
          ...this.payload,
        };
        if (this.table === 'media_items') {
          const dup = rows.some(
            (r) =>
              r.user_id === row.user_id &&
              r.type === row.type &&
              String(r.title).toLowerCase() === String(row.title).toLowerCase(),
          );
          if (dup) return { data: null, error: { code: '23505', message: 'duplicate' } };
          row.completed_at = row.status === 'COMPLETED' ? row.created_at : null;
          row.updated_at = row.created_at;
        }
        rows.push(row);
        out = [row];
      } else {
        out = rows.filter((r) => this.filters.every((f) => f(r)));
        if (this.op === 'update') out.forEach((r) => Object.assign(r, this.payload));
        if (this.op === 'delete') tables[this.table] = rows.filter((r) => !out.includes(r));
      }
      if (this.window) out = out.slice(this.window[0], this.window[1] + 1);
      if (this.mode === 'many') return { data: out, error: null };
      if (!out[0] && this.mode === 'single') return { data: null, error: { code: 'PGRST116' } };
      return { data: out[0] ?? null, error: null };
    }
  }
  return { tables, client: { from: (t: string) => new Query(t) } };
});

vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => db.client }));
vi.mock('@/lib/api/details', () => ({
  findInCatalog: vi.fn(async (type: string, provider: string, externalId: string) => ({
    provider,
    externalId,
    type,
    title: type === 'BOOK' ? 'Dune (edición de bolsillo)' : 'Parásitos',
    author: type === 'BOOK' ? 'Frank Herbert' : undefined,
    year: 2001,
    genres: ['Ficción'],
    coverUrl: 'https://books.google.com/dune.jpg',
  })),
}));
vi.mock('@/lib/api/catalog', () => ({
  searchCatalog: vi.fn(async () => [
    {
      provider: 'tmdb',
      externalId: '1396',
      type: 'SERIES',
      title: 'Breaking Bad',
      year: 2008,
      genres: ['Drama', 'Crimen'],
      coverUrl: 'https://image.tmdb.org/t/p/w500/bb.jpg',
    },
  ]),
}));

const { POST } = await import('@/app/api/mcp/[secret]/route');

const item = (over: Row): Row => ({
  id: randomUUID(),
  user_id: USER,
  type: 'SERIES',
  title: 'Título',
  cover_url: null,
  status: 'COMPLETED',
  rating: null,
  review: null,
  metadata: {},
  provider: null,
  external_id: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  completed_at: null,
  ...over,
});

let rpcId = 0;
async function rpc(method: string, params: Row = {}, secret = SECRET) {
  const response = await POST(
    new Request(`https://kata.test/api/mcp/${secret}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method, params }),
    }),
    { params: Promise.resolve({ secret }) },
  );
  return { status: response.status, body: response.status === 200 ? await response.json() : null };
}
async function call(name: string, args: Row = {}) {
  const { body } = await rpc('tools/call', { name, arguments: args });
  const result = body.result;
  return {
    isError: !!result.isError,
    data: result.isError ? result.content[0].text : JSON.parse(result.content[0].text),
  };
}

beforeEach(() => {
  vi.stubEnv('KATA_MCP_SECRET', SECRET);
  vi.stubEnv('KATA_MCP_USER_ID', USER);
  db.tables.media_items = [
    item({ title: 'The Wire', rating: 5, metadata: { genres: ['Drama', 'Crimen'] } }),
    item({ title: 'Lost', rating: 1.5, metadata: { genres: ['Misterio'] } }),
    item({ title: 'Dune', type: 'BOOK', status: 'READING', metadata: { author: 'Frank Herbert' } }),
    item({ title: 'Secreto ajeno', user_id: OTHER, rating: 5 }),
  ];
  db.tables.collections = [
    { id: randomUUID(), user_id: USER, name: 'Favoritas', description: null },
    { id: randomUUID(), user_id: OTHER, name: 'Ajena', description: null },
  ];
  db.tables.media_items_collections = [];
});

it('hides the endpoint behind the secret', async () => {
  expect((await rpc('tools/list', {}, 'y'.repeat(40))).status).toBe(404);
  vi.stubEnv('KATA_MCP_SECRET', 'corto');
  expect((await rpc('tools/list', {}, 'corto')).status).toBe(404);
});

it('initializes and lists tools with read/write annotations', async () => {
  const init = await rpc('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'test', version: '1' },
  });
  expect(init.body.result.serverInfo.name).toBe('kata');
  const { body } = await rpc('tools/list');
  const tools = Object.fromEntries(
    body.result.tools.map((t: { name: string; annotations: Row }) => [t.name, t.annotations]),
  );
  expect(tools.kata_profile.readOnlyHint).toBe(true);
  expect(tools.kata_add_item.readOnlyHint).toBe(false);
  expect(Object.keys(tools)).toHaveLength(8);
  // Los directorios exigen título y avisos en todas; las que sobrescriben o quitan, marcadas.
  expect(body.result.tools.every((t: Row) => t.title)).toBe(true);
  expect(Object.keys(tools).filter((name) => tools[name].destructiveHint)).toEqual([
    'kata_update_item',
    'kata_remove_from_collection',
  ]);
});

it('summarizes only the owner library', async () => {
  const { data } = await call('kata_profile');
  expect(data.total).toBe(3);
  expect(data.favorites.map((i: Row) => i.title)).toEqual(['The Wire']);
  expect(data.disliked.map((i: Row) => i.title)).toEqual(['Lost']);
  expect(data.inProgress.map((i: Row) => i.title)).toEqual(['Dune']);
  expect(data.topGenres[0]).toMatchObject({ name: 'Drama', loved: 1 });
  const search = await call('kata_search_library', { text: 'herbert' });
  expect(search.data.items.map((i: Row) => i.title)).toEqual(['Dune']);
});

it('adds titles with catalog data, rejects duplicates and invalid states', async () => {
  const added = await call('kata_add_item', {
    type: 'SERIES',
    title: 'breaking bad',
    status: 'WANT_TO_WATCH',
  });
  expect(added.data.added).toBe(true);
  const row = db.tables.media_items.at(-1)!;
  expect(row).toMatchObject({
    user_id: USER,
    provider: 'tmdb',
    external_id: '1396',
    title: 'Breaking Bad',
  });
  expect(
    (await call('kata_add_item', { type: 'SERIES', title: 'Breaking Bad', status: 'COMPLETED' }))
      .data.added,
  ).toBe(false);
  expect(
    (await call('kata_add_item', { type: 'MOVIE', title: 'X', status: 'DROPPED' })).isError,
  ).toBe(true);
  expect(
    (await call('kata_add_item', { type: 'MOVIE', title: 'X', status: 'COMPLETED', rating: 3.3 }))
      .isError,
  ).toBe(true);
});

it('completes a book edition that the title search does not return', async () => {
  const { data } = await call('kata_add_item', {
    type: 'BOOK',
    title: 'Dune de bolsillo',
    status: 'READING',
    provider: 'google-books',
    external_id: 'abc',
  });
  expect(data).toMatchObject({ added: true, item: { author: 'Frank Herbert', year: 2001 } });
  expect(db.tables.media_items.at(-1)).toMatchObject({
    external_id: 'abc',
    cover_url: 'https://books.google.com/dune.jpg',
  });
});

it('completes any title by its id when the name given does not find it', async () => {
  const { data } = await call('kata_add_item', {
    type: 'MOVIE',
    title: 'Gisaengchung',
    status: 'WANT_TO_WATCH',
    provider: 'tmdb',
    external_id: '496243',
  });
  expect(data).toMatchObject({ added: true, item: { title: 'Parásitos' } });
  expect(db.tables.media_items.at(-1)).toMatchObject({
    external_id: '496243',
    cover_url: 'https://books.google.com/dune.jpg',
  });
});

it('updates and organizes only owned titles', async () => {
  const lost = db.tables.media_items.find((r) => r.title === 'Lost')!;
  const foreign = db.tables.media_items.find((r) => r.user_id === OTHER)!;
  const updated = await call('kata_update_item', { id: lost.id, rating: null, status: 'DROPPED' });
  expect(updated.data.after).toMatchObject({ rating: null, status: 'DROPPED' });
  expect((await call('kata_update_item', { id: foreign.id, rating: 0 })).isError).toBe(true);
  expect(foreign.rating).toBe(5);

  await call('kata_add_to_collection', { item_id: lost.id, collection_name: 'favoritas' });
  await call('kata_add_to_collection', {
    item_id: lost.id,
    collection_name: 'Nueva',
    create_if_missing: true,
  });
  expect(
    (await call('kata_add_to_collection', { item_id: lost.id, collection_name: 'Ajena' })).isError,
  ).toBe(true);
  expect(
    (await call('kata_add_to_collection', { item_id: foreign.id, collection_name: 'Favoritas' }))
      .isError,
  ).toBe(true);
  const { data } = await call('kata_list_collections');
  expect(data.map((c: { name: string; items: Row[] }) => [c.name, c.items.length])).toEqual([
    ['Favoritas', 1],
    ['Nueva', 1],
  ]);
  await call('kata_remove_from_collection', { item_id: lost.id, collection_name: 'Nueva' });
  expect(db.tables.media_items_collections).toHaveLength(1);
});

it('reads and sets progress without losing the rest of the metadata', async () => {
  const dune = db.tables.media_items.find((r) => r.title === 'Dune')!;
  const set = (id: unknown, progress: unknown) => call('kata_update_item', { id, progress });
  const first = await set(dune.id, { current: 120, total: 350 });
  expect(first.data.after).toMatchObject({
    status: 'READING',
    progress: { current: 120, total: 350 },
  });
  expect(dune.metadata).toEqual({
    author: 'Frank Herbert',
    progress: { current: 120, total: 350 },
  });
  // El total se conserva si no se menciona, se quita con null y no se cree si se queda corto.
  expect((await set(dune.id, { current: 130 })).data.after.progress).toEqual({
    current: 130,
    total: 350,
  });
  expect((await set(dune.id, { current: 400 })).data.after.progress).toEqual({ current: 400 });
  await set(dune.id, { current: 10, total: 350 });
  expect((await set(dune.id, { current: 11, total: null })).data.after.progress).toEqual({
    current: 11,
  });
  // Cambiar otra cosa no toca el progreso, y terminar tampoco.
  await call('kata_update_item', { id: dune.id, status: 'COMPLETED', rating: 5 });
  expect(dune.metadata).toEqual({ author: 'Frank Herbert', progress: { current: 11 } });
  const listed = await call('kata_search_library', { text: 'dune' });
  expect(listed.data.items[0].progress).toEqual({ current: 11 });
  await set(dune.id, null);
  expect(dune.metadata).toEqual({ author: 'Frank Herbert' });
});

it('keeps the season of a series and rejects progress that does not fit the type', async () => {
  const wire = db.tables.media_items.find((r) => r.title === 'The Wire')!;
  const dune = db.tables.media_items.find((r) => r.title === 'Dune')!;
  const foreign = db.tables.media_items.find((r) => r.user_id === OTHER)!;
  const set = (id: unknown, progress: unknown) => call('kata_update_item', { id, progress });
  await set(wire.id, { current: 4, total: 12, season: 2 });
  expect((await set(wire.id, { current: 5 })).data.after.progress).toEqual({
    current: 5,
    total: 12,
    season: 2,
  });
  // El total era el de la segunda temporada.
  expect((await set(wire.id, { current: 1, season: 3 })).data.after.progress).toEqual({
    current: 1,
    season: 3,
  });
  for (const [id, progress] of [
    [dune.id, { current: 3, season: 1 }],
    [dune.id, { current: 3.5 }],
    [dune.id, { current: 400, total: 350 }],
    [dune.id, { current: -1 }],
    [dune.id, { current: 3, total: 0 }],
    [foreign.id, { current: 3 }],
  ])
    expect((await set(id, progress)).isError).toBe(true);
  expect(dune.metadata).toEqual({ author: 'Frank Herbert' });
  expect(foreign.metadata).toEqual({});
});

it('treats films as seen or not, without progress', async () => {
  expect(
    (await call('kata_add_item', { type: 'MOVIE', title: 'Heat', status: 'WATCHING' })).isError,
  ).toBe(true);
  const { data } = await call('kata_add_item', {
    type: 'MOVIE',
    title: 'Heat',
    status: 'WANT_TO_WATCH',
  });
  const film = db.tables.media_items.find((r) => r.title === 'Heat')!;
  expect(data).toBeTruthy();
  const update = (args: object) => call('kata_update_item', { id: film.id, ...args });
  expect((await update({ progress: { current: 45 } })).isError).toBe(true);
  expect((await update({ status: 'WATCHING' })).isError).toBe(true);
  expect((await update({ status: 'COMPLETED' })).data.after.status).toBe('COMPLETED');
});

it('can stop using the film catalogue without breaking the rest', async () => {
  vi.stubEnv('KATA_MCP_TMDB', 'off');
  expect((await call('kata_search_catalog', { type: 'SERIES', query: 'x' })).isError).toBe(true);
  expect((await call('kata_search_catalog', { type: 'GAME', query: 'x' })).isError).toBe(false);
  const { data } = await call('kata_add_item', {
    type: 'SERIES',
    title: 'Breaking Bad',
    status: 'COMPLETED',
  });
  expect(data).toMatchObject({ added: true, item: { title: 'Breaking Bad' } });
  expect(db.tables.media_items.at(-1)!.external_id ?? null).toBeNull();
});

it('does not reveal internal errors', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(db.client, 'from').mockImplementation(() => {
    throw new Error('relation secreta');
  });
  const result = await call('kata_profile');
  expect(result.isError).toBe(true);
  expect(result.data).not.toContain('secreta');
});
