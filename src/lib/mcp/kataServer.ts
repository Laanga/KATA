import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import { searchCatalog } from '@/lib/api/catalog';
import { findInCatalog } from '@/lib/api/details';
import { statusChoices } from '@/lib/utils/constants';
import { sameMedia } from '@/lib/utils/mediaIdentity';
import { cleanProgress, hasProgress } from '@/lib/utils/progress';
import { SITE_URL } from '@/lib/utils/site';
import {
  dbRowToMediaItem,
  mediaItemToDbInsert,
  mediaItemToDbUpdate,
  type Database,
  type MediaMetadata,
} from '@/types/supabase';
import type { MediaItem, MediaProvider, MediaStatus, MediaType } from '@/types/media';

/**
 * Servidor MCP de Kata: expone la biblioteca de una persona a un asistente (ChatGPT, Claude…).
 * Todas las consultas filtran por `userId`: el conector personal usa la clave secreta, que no
 * aplica RLS; en el oficial es una segunda barrera sobre las políticas de la base de datos.
 */
export interface KataContext {
  db: SupabaseClient<Database>;
  userId: string;
}

const TYPES = ['MOVIE', 'SERIES', 'BOOK', 'GAME'] as const;
const STATUSES = [
  'WANT_TO_WATCH',
  'WATCHING',
  'WANT_TO_READ',
  'READING',
  'WANT_TO_PLAY',
  'PLAYING',
  'COMPLETED',
  'DROPPED',
] as const;
const GROUPS: Record<string, MediaStatus[]> = {
  PENDING: ['WANT_TO_READ', 'WANT_TO_PLAY', 'WANT_TO_WATCH'],
  IN_PROGRESS: ['READING', 'PLAYING', 'WATCHING'],
};
const PROVIDERS = ['tmdb', 'igdb', 'rawg', 'google-books', 'openlibrary'] as const;

const rating = z
  .number()
  .min(0)
  .max(5)
  .refine((n) => Number.isInteger(n * 2), 'La nota va de 0 a 5 en pasos de 0,5');

const progressInput = z
  .object({
    current: z
      .number()
      .min(0)
      .max(100_000)
      .describe('Página (libros), episodio (series) u horas jugadas (juegos)'),
    total: z
      .number()
      .min(1)
      .max(100_000)
      .nullable()
      .optional()
      .describe(
        'Total en la misma unidad; en series, episodios de esa temporada. Omítelo si no lo sabes; null lo quita',
      ),
    season: z.number().int().min(1).max(1000).optional().describe('Temporada, solo en series'),
  })
  .nullable()
  .optional()
  .describe('Por dónde va. null lo borra. Lo que se omite se conserva. No cambia el estado');

const ok = (data: unknown) => ({
  content: [{ type: 'text' as const, text: JSON.stringify(data) }],
});
const fail = (message: string) => ({
  isError: true,
  content: [{ type: 'text' as const, text: message }],
});

/** Los detalles de un fallo inesperado se quedan en el registro del servidor. */
const safe =
  <A extends unknown[]>(
    run: (...args: A) => Promise<ReturnType<typeof ok> | ReturnType<typeof fail>>,
  ) =>
  async (...args: A) => {
    try {
      return await run(...args);
    } catch (error) {
      console.error('[MCP] Error en una herramienta:', error);
      return fail('Kata no ha podido completar la operación. Inténtalo de nuevo.');
    }
  };

/** Con KATA_MCP_TMDB=off, los asistentes dejan de usar el catálogo de películas y series. */
const inCatalog = (type: MediaType) =>
  process.env.KATA_MCP_TMDB !== 'off' || type === 'BOOK' || type === 'GAME';

/** Une lo indicado con lo guardado; devuelve un texto si no es válido para ese tipo. */
function mergeProgress(
  { type, progress: saved }: MediaItem,
  input: { current: number; total?: number | null; season?: number },
) {
  if (!hasProgress(type))
    return 'Las películas no llevan progreso: usa status COMPLETED si la ha visto';
  if (type !== 'SERIES' && input.season !== undefined) return 'season solo se usa en series';
  if (type !== 'GAME' && ![input.current, input.total ?? 0].every(Number.isInteger))
    return 'Solo los juegos admiten decimales en el progreso';
  if (type !== 'GAME' && input.total && input.current > input.total)
    return 'current no puede ser mayor que total';
  const season = input.season ?? saved?.season;
  // El total guardado de una serie es el de su temporada: no vale para otra.
  const kept = season === saved?.season ? saved?.total : undefined;
  const total = input.total === undefined ? kept : (input.total ?? undefined);
  return cleanProgress(type, { current: input.current, total, season });
}

/** Representación compacta de un título para el asistente. */
function compact(item: MediaItem) {
  return {
    id: item.id,
    title: item.title,
    type: item.type,
    status: item.status,
    rating: item.rating,
    year: item.releaseYear,
    genres: item.genres?.length ? item.genres : undefined,
    author: item.author,
    platform: item.platform,
    review: item.review,
    progress: (hasProgress(item.type) && item.progress) || undefined,
    added: item.createdAt.slice(0, 10),
    completed: item.completedAt?.slice(0, 10),
  };
}

async function loadItems({ db, userId }: KataContext): Promise<MediaItem[]> {
  const items: MediaItem[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await db
      .from('media_items')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .order('id')
      .range(offset, offset + 999);
    if (error) throw error;
    items.push(...data.map(dbRowToMediaItem));
    if (data.length < 1000) return items;
  }
}

async function loadItem({ db, userId }: KataContext, id: string) {
  const { data, error } = await db
    .from('media_items')
    .select('*')
    .eq('user_id', userId)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function loadCollections({ db, userId }: KataContext) {
  const { data, error } = await db
    .from('collections')
    .select('id, name, description')
    .eq('user_id', userId)
    .order('name');
  if (error) throw error;
  return data;
}

function countBy<T>(list: T[], key: (item: T) => string) {
  const out: Record<string, number> = {};
  for (const item of list) out[key(item)] = (out[key(item)] ?? 0) + 1;
  return out;
}

const byRatingDesc = (a: MediaItem, b: MediaItem) =>
  (b.rating ?? -1) - (a.rating ?? -1) || b.createdAt.localeCompare(a.createdAt);

/** Resumen de gustos: lo que un asistente necesita para recomendar. */
export function buildProfile(items: MediaItem[]) {
  const rated = items.filter((i) => i.rating !== null);
  const genres = new Map<
    string,
    { count: number; ratingSum: number; rated: number; loved: number }
  >();
  for (const item of items) {
    for (const genre of item.genres ?? []) {
      const g = genres.get(genre) ?? { count: 0, ratingSum: 0, rated: 0, loved: 0 };
      g.count++;
      if (item.rating !== null) {
        g.rated++;
        g.ratingSum += item.rating;
        if (item.rating >= 4) g.loved++;
      }
      genres.set(genre, g);
    }
  }
  const pick = (list: MediaItem[], n: number) => list.slice(0, n).map(compact);
  return {
    total: items.length,
    byType: countBy(items, (i) => i.type),
    byStatus: countBy(items, (i) => i.status),
    averageRating: rated.length
      ? Math.round((rated.reduce((s, i) => s + (i.rating ?? 0), 0) / rated.length) * 10) / 10
      : null,
    topGenres: [...genres.entries()]
      .map(([name, g]) => ({
        name,
        count: g.count,
        loved: g.loved,
        averageRating: g.rated ? Math.round((g.ratingSum / g.rated) * 10) / 10 : null,
      }))
      .sort((a, b) => b.loved - a.loved || b.count - a.count)
      .slice(0, 15),
    favorites: pick(rated.filter((i) => (i.rating ?? 0) >= 4).sort(byRatingDesc), 30),
    disliked: pick(
      rated.filter((i) => (i.rating ?? 5) <= 2).sort((a, b) => byRatingDesc(b, a)),
      15,
    ),
    inProgress: pick(
      items.filter((i) => GROUPS.IN_PROGRESS.includes(i.status)),
      20,
    ),
    pending: pick(
      items.filter((i) => GROUPS.PENDING.includes(i.status)),
      25,
    ),
    recentlyCompleted: pick(
      items
        .filter((i) => i.status === 'COMPLETED' && i.completedAt)
        .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? '')),
      15,
    ),
    dropped: pick(
      items.filter((i) => i.status === 'DROPPED'),
      15,
    ),
    note: 'Para ver todos los títulos usa kata_search_library.',
  };
}

const lower = (s?: string) => (s ?? '').toLocaleLowerCase();

export function createKataServer(ctx: KataContext) {
  const server = new McpServer(
    {
      name: 'kata',
      title: 'Kata',
      version: '1.0.0',
      websiteUrl: SITE_URL,
      icons: [192, 512].map((size) => ({
        src: `${SITE_URL}/icons/android-chrome-${size}x${size}.png`,
        mimeType: 'image/png',
        sizes: [`${size}x${size}`],
      })),
    },
    {
      instructions: [
        'Kata es la biblioteca personal del usuario de películas, series, libros y videojuegos, con estado, nota de 0 a 5 y reseñas.',
        'Para recomendar, llama primero a kata_profile, no recomiendes títulos que ya estén en la biblioteca y usa kata_search_catalog para comprobar que existen.',
        'Estados: películas WANT_TO_WATCH (sin ver) o COMPLETED (vista); series WANT_TO_WATCH/WATCHING; libros WANT_TO_READ/READING; juegos WANT_TO_PLAY/PLAYING; series, libros y juegos, además, COMPLETED y DROPPED.',
        'progress indica por dónde va: página, episodio y temporada u horas jugadas, según el tipo; las películas no lo llevan. Se actualiza con kata_update_item.',
        'Antes de añadir, busca el título con kata_search_catalog y pasa provider y external_id para guardar portada y géneros. Entre ediciones del mismo libro, elige una con has_cover.',
      ].join(' '),
    },
  );

  server.registerTool(
    'kata_profile',
    {
      title: 'Perfil de gustos',
      description:
        'Resumen de la biblioteca: totales, géneros favoritos, títulos mejor y peor valorados, lo que está en curso, pendiente, terminado recientemente y abandonado. Úsalo antes de recomendar.',
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    safe(async () => ok(buildProfile(await loadItems(ctx)))),
  );

  server.registerTool(
    'kata_search_library',
    {
      title: 'Buscar en mi biblioteca',
      description:
        'Lista y filtra los títulos guardados en Kata. Todos los filtros son opcionales. Devuelve los id necesarios para actualizar títulos.',
      inputSchema: {
        type: z.enum(TYPES).optional(),
        status: z
          .enum([...STATUSES, 'PENDING', 'IN_PROGRESS'])
          .optional()
          .describe('Estado exacto, o PENDING (por ver/leer/jugar) e IN_PROGRESS (en curso)'),
        text: z.string().max(100).optional().describe('Busca en título, autor y reseña'),
        genre: z.string().max(60).optional(),
        min_rating: z.number().min(0).max(5).optional(),
        max_rating: z.number().min(0).max(5).optional(),
        unrated: z.boolean().optional().describe('Solo títulos sin nota'),
        sort: z.enum(['recent', 'rating', 'title', 'completed']).default('recent'),
        limit: z.number().int().min(1).max(500).default(100),
        offset: z.number().int().min(0).default(0),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    safe(async (args) => {
      let items = await loadItems(ctx);
      if (args.type) items = items.filter((i) => i.type === args.type);
      if (args.status) {
        const statuses = GROUPS[args.status] ?? [args.status];
        items = items.filter((i) => statuses.includes(i.status));
      }
      if (args.text) {
        const q = lower(args.text);
        items = items.filter((i) =>
          [i.title, i.author, i.review].some((field) => lower(field).includes(q)),
        );
      }
      if (args.genre) {
        const g = lower(args.genre);
        items = items.filter((i) => i.genres?.some((genre) => lower(genre).includes(g)));
      }
      if (args.min_rating !== undefined)
        items = items.filter((i) => i.rating !== null && i.rating >= args.min_rating!);
      if (args.max_rating !== undefined)
        items = items.filter((i) => i.rating !== null && i.rating <= args.max_rating!);
      if (args.unrated) items = items.filter((i) => i.rating === null);
      if (args.sort === 'rating') items.sort(byRatingDesc);
      if (args.sort === 'title') items.sort((a, b) => a.title.localeCompare(b.title, 'es'));
      if (args.sort === 'completed')
        items.sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));
      return ok({
        total: items.length,
        offset: args.offset,
        items: items.slice(args.offset, args.offset + args.limit).map(compact),
      });
    }),
  );

  server.registerTool(
    'kata_list_collections',
    {
      title: 'Mis colecciones',
      description: 'Colecciones del usuario con sus títulos.',
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    safe(async () => {
      const [collections, items] = await Promise.all([loadCollections(ctx), loadItems(ctx)]);
      const ids = collections.map((c) => c.id);
      const links: { collection_id: string; media_item_id: string }[] = [];
      if (ids.length) {
        for (let offset = 0; ; offset += 1000) {
          const { data, error } = await ctx.db
            .from('media_items_collections')
            .select('collection_id, media_item_id')
            .in('collection_id', ids)
            .order('id')
            .range(offset, offset + 999);
          if (error) throw error;
          links.push(...data);
          if (data.length < 1000) break;
        }
      }
      const byId = new Map(items.map((i) => [i.id, i]));
      return ok(
        collections.map((c) => ({
          id: c.id,
          name: c.name,
          description: c.description ?? undefined,
          items: links
            .filter((l) => l.collection_id === c.id)
            .map((l) => byId.get(l.media_item_id))
            .filter((i): i is MediaItem => !!i)
            .map((i) => ({
              id: i.id,
              title: i.title,
              type: i.type,
              status: i.status,
              rating: i.rating,
            })),
        })),
      );
    }),
  );

  server.registerTool(
    'kata_search_catalog',
    {
      title: 'Buscar en el catálogo',
      description:
        'Busca títulos reales en TMDB (películas y series), IGDB (juegos) y Google Books/Open Library (libros). Indica si ya están en la biblioteca.',
      inputSchema: {
        type: z.enum(TYPES),
        query: z.string().min(1).max(100),
        limit: z.number().int().min(1).max(20).default(8),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    safe(async ({ type, query, limit }) => {
      if (!inCatalog(type)) return fail('El catálogo de películas y series no está disponible');
      const [results, items] = await Promise.all([searchCatalog(type, query), loadItems(ctx)]);
      // Las ediciones sin portada van al final: guardadas se ven vacías en la biblioteca.
      const ranked = [...results].sort((a, b) => Number(!a.coverUrl) - Number(!b.coverUrl));
      return ok(
        ranked.slice(0, limit).map((r) => {
          const owned = items.find((i) => sameMedia(i, r));
          return {
            provider: r.provider,
            external_id: r.externalId,
            title: r.title,
            type: r.type,
            year: r.year,
            genres: r.genres.length ? r.genres : undefined,
            author: r.author,
            platform: r.platform,
            overview: r.overview?.slice(0, 300),
            has_cover: !!r.coverUrl,
            in_library: owned
              ? { id: owned.id, status: owned.status, rating: owned.rating }
              : false,
          };
        }),
      );
    }),
  );

  server.registerTool(
    'kata_add_item',
    {
      title: 'Añadir a Kata',
      description:
        'Añade un título a la biblioteca. Pasa provider y external_id de kata_search_catalog; si faltan, se busca el título automáticamente para completar portada, año y géneros.',
      inputSchema: {
        type: z.enum(TYPES),
        title: z.string().trim().min(1).max(200),
        status: z.enum(STATUSES),
        rating: rating.nullable().optional(),
        review: z.string().max(500).optional(),
        provider: z.enum(PROVIDERS).optional(),
        external_id: z.string().max(200).optional(),
        year: z.number().int().min(1).max(3000).optional(),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    safe(async (args) => {
      const type = args.type as MediaType;
      if (!statusChoices(type).includes(args.status))
        return fail(`Estado no válido para ${type}. Usa: ${statusChoices(type).join(', ')}`);
      if (!!args.provider !== !!args.external_id) return fail('provider y external_id van juntos');

      // Completa los datos desde el catálogo, como hace la app al guardar un resultado.
      let match;
      try {
        const results = inCatalog(type) ? await searchCatalog(type, args.title) : [];
        match = args.external_id
          ? results.find((r) => r.provider === args.provider && r.externalId === args.external_id)
          : results.find(
              (r) => lower(r.title) === lower(args.title) && (!args.year || r.year === args.year),
            );
        // El título del asistente no siempre lo encuentra: otro idioma, otra edición…
        if (!match && args.external_id && args.provider && inCatalog(type))
          match = await findInCatalog(type, args.provider, args.external_id);
      } catch {
        match = undefined;
      }

      const item: Omit<MediaItem, 'id' | 'createdAt' | 'updatedAt'> = {
        type,
        title: match?.title ?? args.title,
        status: args.status,
        rating: args.rating ?? null,
        review: args.review || undefined,
        coverUrl: match?.coverUrl ?? '',
        provider: (args.provider ?? match?.provider) as MediaProvider | undefined,
        externalId: args.external_id ?? match?.externalId,
        releaseYear: args.year ?? match?.year,
        genres: match?.genres.length ? match.genres : undefined,
        author: match?.author,
        platform: match?.platform,
      };

      const existing = (await loadItems(ctx)).find((i) => sameMedia(i, item));
      if (existing)
        return ok({
          added: false,
          message: 'Ya estaba en la biblioteca. Usa kata_update_item para cambiarlo.',
          item: compact(existing),
        });

      const { data, error } = await ctx.db
        .from('media_items')
        .insert(mediaItemToDbInsert(item, ctx.userId))
        .select()
        .single();
      if (error) {
        if (error.code === '23505') return fail('Este título ya existe en la biblioteca');
        throw error;
      }
      return ok({ added: true, item: compact(dbRowToMediaItem(data)) });
    }),
  );

  server.registerTool(
    'kata_update_item',
    {
      title: 'Actualizar un título',
      description:
        'Cambia el estado, la nota, la reseña o el progreso (por dónde va) de un título de la biblioteca (id de kata_search_library). rating null quita la nota; review vacío quita la reseña; progress null quita el progreso.',
      inputSchema: {
        id: z.uuid(),
        status: z.enum(STATUSES).optional(),
        rating: rating.nullable().optional(),
        review: z.string().max(500).optional(),
        progress: progressInput,
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    safe(async ({ id, status, rating: newRating, review, progress }) => {
      const row = await loadItem(ctx, id);
      if (!row) return fail('No existe ese título en la biblioteca');
      const current = dbRowToMediaItem(row);
      if (status && !statusChoices(current.type).includes(status))
        return fail(
          `Estado no válido para ${current.type}. Usa: ${statusChoices(current.type).join(', ')}`,
        );
      const updates: Partial<MediaItem> = {};
      if (status) updates.status = status;
      if (newRating !== undefined) updates.rating = newRating;
      if (review !== undefined) updates.review = review;
      if (progress === null) updates.progress = null;
      else if (progress) {
        const merged = mergeProgress(current, progress);
        if (typeof merged === 'string') return fail(merged);
        updates.progress = merged;
      }
      if (!Object.keys(updates).length) return fail('No hay cambios que aplicar');
      const { data, error } = await ctx.db
        .from('media_items')
        .update(mediaItemToDbUpdate(updates, (row.metadata ?? {}) as MediaMetadata))
        .eq('user_id', ctx.userId)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return ok({
        updated: true,
        before: compact(current),
        after: compact(dbRowToMediaItem(data)),
      });
    }),
  );

  const collectionInput = {
    item_id: z.uuid(),
    collection_id: z.uuid().optional(),
    collection_name: z.string().trim().min(1).max(100).optional(),
  };
  type CollectionArgs = { item_id: string; collection_id?: string; collection_name?: string };
  async function findTarget(args: CollectionArgs) {
    const [item, collections] = await Promise.all([
      loadItem(ctx, args.item_id),
      loadCollections(ctx),
    ]);
    const collection = collections.find((c) =>
      args.collection_id
        ? c.id === args.collection_id
        : lower(c.name.trim()) === lower(args.collection_name),
    );
    const missing = () =>
      fail(
        `No existe esa colección. Colecciones: ${collections.map((c) => c.name).join(', ') || 'ninguna'}`,
      );
    return { item, collection, missing };
  }

  server.registerTool(
    'kata_add_to_collection',
    {
      title: 'Añadir a una colección',
      description:
        'Añade un título a una colección, identificada por id o por nombre. Con create_if_missing se crea la colección si no existe.',
      inputSchema: { ...collectionInput, create_if_missing: z.boolean().default(false) },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    safe(async (args) => {
      if (!args.collection_id && !args.collection_name)
        return fail('Indica collection_id o collection_name');
      const target = await findTarget(args);
      if (!target.item) return fail('No existe ese título en la biblioteca');
      let { collection } = target;
      if (!collection && !args.collection_id && args.collection_name && args.create_if_missing) {
        const { data, error } = await ctx.db
          .from('collections')
          .insert({ user_id: ctx.userId, name: args.collection_name })
          .select('id, name, description')
          .single();
        if (error) throw error;
        collection = data;
      }
      if (!collection) return target.missing();
      const { error } = await ctx.db
        .from('media_items_collections')
        .insert({ media_item_id: target.item.id, collection_id: collection.id });
      if (error && error.code !== '23505') throw error;
      return ok({ added: true, item: target.item.title, collection: collection.name });
    }),
  );

  server.registerTool(
    'kata_remove_from_collection',
    {
      title: 'Quitar de una colección',
      description:
        'Quita un título de una colección, identificada por id o por nombre. El título sigue en la biblioteca.',
      inputSchema: collectionInput,
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    safe(async (args) => {
      if (!args.collection_id && !args.collection_name)
        return fail('Indica collection_id o collection_name');
      const { item, collection, missing } = await findTarget(args);
      if (!item) return fail('No existe ese título en la biblioteca');
      if (!collection) return missing();
      const { error } = await ctx.db
        .from('media_items_collections')
        .delete()
        .eq('media_item_id', item.id)
        .eq('collection_id', collection.id);
      if (error) throw error;
      return ok({ removed: true, item: item.title, collection: collection.name });
    }),
  );

  return server;
}
