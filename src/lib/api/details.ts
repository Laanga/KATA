import { fetchGoogleVolume } from './catalog';
import { getIGDBToken } from './igdb';
import { providerFetch } from './providerFetch';
import { normalizeMedia, type MediaResult } from '@/lib/media/results';
import type { DetailsQuery, TitleDetails, WatchOption } from '@/types/details';
import type { MediaProvider, MediaType } from '@/types/media';

// Un día: los catálogos cambian poco y TMDB no permite conservar sus datos más de seis meses.
const DAY = 86400;
const MAX_SYNOPSIS = 5000;

/* ---------- Entrada ---------- */

const TYPES: MediaType[] = ['BOOK', 'GAME', 'MOVIE', 'SERIES'];
const PROVIDERS: Record<MediaProvider, MediaType[]> = {
  tmdb: ['MOVIE', 'SERIES'],
  igdb: ['GAME'],
  rawg: ['GAME'],
  'google-books': ['BOOK'],
  openlibrary: ['BOOK'],
};
// Los identificadores acaban en direcciones y en el lenguaje de consultas de IGDB.
const ID_PATTERNS: Partial<Record<MediaProvider, RegExp>> = {
  tmdb: /^[1-9]\d{0,8}$/,
  igdb: /^[1-9]\d{0,8}$/,
  'google-books': /^[\w-]{4,40}$/,
  openlibrary: /^\/(works\/OL\d{1,12}W|books\/OL\d{1,12}M)$/,
};

const cleanParam = (value: string | null, max: number) =>
  (value ?? '')
    .replace(/\p{Cc}+/gu, ' ')
    .trim()
    .slice(0, max);

/**
 * Lee y valida los parámetros; `null` si no se puede consultar nada. Un identificador que no
 * encaja con su proveedor se descarta y el título se busca por su nombre.
 */
export function parseDetailsQuery(params: URLSearchParams): DetailsQuery | null {
  const type = TYPES.find((value) => value === params.get('type'));
  const title = cleanParam(params.get('title'), 200);
  if (!type || !title) return null;
  const provider = params.get('provider') as MediaProvider | null;
  if (provider && !Object.hasOwn(PROVIDERS, provider)) return null;
  const id = params.get('id') ?? '';
  const usable =
    provider && PROVIDERS[provider].includes(type) && ID_PATTERNS[provider]?.test(id)
      ? { provider, externalId: id }
      : {};
  const year = params.get('year') ?? '';
  return {
    type,
    title,
    ...usable,
    releaseYear: /^[12]\d{3}$/.test(year) ? Number(year) : undefined,
    author: cleanParam(params.get('author'), 100) || undefined,
  };
}

/* ---------- Texto ---------- */

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  laquo: '«',
  raquo: '»',
};

/** Texto sin etiquetas y con sus párrafos. Se muestra siempre como texto, nunca como HTML. */
export function plainText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const text = value
    .slice(0, 20000)
    // Un salto a mitad de frase es del texto original, no un párrafo.
    .replace(/([\p{L}\p{N},])\r?\n(?=\p{Ll})/gu, '$1 ')
    .replace(/<(script|style)\b[^>]*>[^]*?<\/\1\s*>/gi, '')
    .replace(/<\/(p|div|h[1-6])\s*>/gi, '\n\n')
    .replace(/<(br|\/li)\b[^>]*>/gi, '\n')
    .replace(/<[/!]?[a-z-][^>]*>/gi, '')
    .replace(/&(#x[\da-f]{1,6}|#\d{1,7}|[a-z]{2,6});/gi, (entity, name: string) => {
      if (name[0] !== '#') return ENTITIES[name.toLowerCase()] ?? entity;
      const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : Number(name.slice(1));
      return code > 31 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff)
        ? String.fromCodePoint(code)
        : ' ';
    })
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{2,}/g, '\n\n')
    .trim();
  if (text.length <= MAX_SYNOPSIS) return text || undefined;
  return `${text.slice(0, MAX_SYNOPSIS).replace(/\s+\S*$/, '')}…`;
}

/** Open Library mezcla la sinopsis con enlaces en Markdown, fuentes y listas de otras ediciones. */
function openLibraryText(value: unknown) {
  const raw = value && typeof value === 'object' && 'value' in value ? value.value : value;
  if (typeof raw !== 'string') return undefined;
  return plainText(
    raw
      .slice(0, 20000)
      .split(/\r?\n\s*-{4,}/)[0]
      .replace(/\(\[[^\]\n]{1,200}\](\[[^\]\n]{1,20}\]|\([^)\n]{1,500}\))\)/g, '')
      .replace(/^ {0,3}\[[^\]\n]{1,20}\]:.*$/gm, '')
      .replace(/\[([^\]\n]{1,200})\](\[[^\]\n]{1,20}\]|\([^)\n]{1,500}\))/g, '$1'),
  );
}

const COMMON_WORDS = {
  es: new Set('de la que el en y los las un una por con su para del se es'.split(' ')),
  en: new Set('the of and to in is his her with for that from by an on it'.split(' ')),
};
/** Los catálogos de libros indican el idioma de la edición, que no siempre es el del resumen. */
function guessLanguage(text?: string): 'es' | 'en' | undefined {
  const words = (text ?? '').toLowerCase().match(/\p{L}+/gu) ?? [];
  const count = (language: 'es' | 'en') =>
    words.filter((word) => COMMON_WORDS[language].has(word)).length;
  const [es, en] = [count('es'), count('en')];
  if (Math.max(es, en) < 3) return undefined;
  return es > en * 2 ? 'es' : en > es * 2 ? 'en' : undefined;
}

/* ---------- Comparación de títulos ---------- */

export const titleKey = (title: string) =>
  title
    .normalize('NFD')
    .replace(/\p{M}|['’`´]/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/(^| )(and|y)(?= |$)/g, ' ')
    .replace(/ +/g, ' ')
    .trim();
const withoutNotes = (title: string) => title.replace(/[([][^)\]]*[)\]]/g, ' ').trim() || title;

/** Un nombre contiene al otro y comparten la mayor parte: «Zelda: Breath of the Wild». */
function overlaps(a: string, b: string) {
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return (
    short.includes(' ') && short.length / long.length >= 0.6 && ` ${long} `.includes(` ${short} `)
  );
}

/** Basta con compartir el apellido o la mitad del nombre; tolera iniciales y transcripciones. */
function sameAuthor(a: string, b: string) {
  const parts = (name: string) => [
    ...new Set(
      titleKey(name)
        .split(' ')
        .filter((part) => part.length > 2)
        .map((part) => part.slice(0, 4)),
    ),
  ];
  const [first, second] = [parts(a), parts(b)];
  const shared = first.filter((part) => second.includes(part)).length;
  return shared > 0 && shared / Math.min(first.length, second.length) >= 0.5;
}

const yearGap = (wanted?: number, found?: number) =>
  wanted ? (found ? Math.abs(wanted - found) : 3) : 0;
/** Entre títulos iguales gana el más conocido, salvo que el año apunte a otro. */
const likelihood = (votes: number | undefined, gap: number) =>
  Math.log10((votes ?? 0) + 1) - 1.5 * Math.min(gap, 4);
const best = <T>(list: T[], score: (item: T) => number): T | undefined =>
  list.reduce<T | undefined>(
    (top, item) => (top === undefined || score(item) > score(top) ? item : top),
    undefined,
  );

/* ---------- Consultas ---------- */

async function getJson<T>(input: string | URL, init: RequestInit = {}): Promise<T | null> {
  const response = await providerFetch(input, { ...init, next: { revalidate: DAY } });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`El catálogo respondió ${response.status}`);
  return response.json();
}

const toDetails = (media: MediaResult): TitleDetails => ({
  type: media.type,
  provider: media.provider,
  externalId: media.externalId,
  title: media.title,
  matchedBy: 'id',
  coverUrl: media.coverUrl,
  releaseYear: media.year,
  author: media.author,
  genres: media.genres,
});

const positive = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : undefined;

/* ---------- TMDB: películas y series ---------- */

interface TmdbProvider {
  provider_name: string;
  logo_path?: string | null;
  display_priority?: number;
}
interface TmdbRegion {
  link?: string;
  flatrate?: TmdbProvider[];
  rent?: TmdbProvider[];
  buy?: TmdbProvider[];
}
interface TmdbDetails {
  id: number;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  release_date?: string;
  first_air_date?: string;
  overview?: string;
  runtime?: number | null;
  episode_run_time?: number[];
  last_episode_to_air?: { runtime?: number | null } | null;
  seasons?: { season_number: number; episode_count: number }[];
  'season/1'?: { episodes?: { runtime?: number | null }[] };
  translations?: {
    translations?: {
      iso_639_1: string;
      data?: { title?: string; name?: string; overview?: string };
    }[];
  };
  alternative_titles?: { titles?: { title: string }[]; results?: { title: string }[] };
  'watch/providers'?: { results?: Record<string, TmdbRegion | undefined> };
}
interface TmdbSearchItem extends Pick<
  TmdbDetails,
  'id' | 'title' | 'name' | 'original_title' | 'original_name' | 'release_date' | 'first_air_date'
> {
  vote_count?: number;
}

/** La misma plataforma llega varias veces: con anuncios, como canal de otra o con un extra. */
function watchOptions(list: TmdbProvider[] = []): WatchOption[] {
  const sorted = list
    .filter((option) => typeof option.provider_name === 'string')
    .sort((a, b) => (a.display_priority ?? 999) - (b.display_priority ?? 999));
  const tidy = (name: string) =>
    name.replace(/( (basic|standard|premium))? with ads$/i, '').replace(/ ficción total$/i, '');
  const key = (name: string) => titleKey(name).replaceAll(' ', '');
  const own = new Set(sorted.map((option) => key(tidy(option.provider_name.trim()))));
  const options = new Map<string, WatchOption>();
  for (const option of sorted) {
    const name = tidy(option.provider_name.trim());
    const channelOf = name.replace(/ (amazon|apple tv) channel$/i, '');
    if (channelOf !== name && own.has(key(channelOf))) continue;
    if (options.has(key(name))) continue;
    options.set(key(name), {
      name,
      logoUrl: /^\/[\w-]+\.\w+$/.test(option.logo_path ?? '')
        ? `https://image.tmdb.org/t/p/w92${option.logo_path}`
        : undefined,
    });
  }
  return [...options.values()];
}

function tmdbWatch(region?: TmdbRegion): TitleDetails['watch'] {
  if (!region) return undefined;
  return {
    link: region.link?.startsWith('https://www.themoviedb.org/') ? region.link : undefined,
    subscription: watchOptions(region.flatrate),
    rent: watchOptions(region.rent),
    buy: watchOptions(region.buy),
  };
}

/** El último episodio puede ser un final más largo: mejor la duración habitual de la primera. */
function episodeMinutes(series: TmdbDetails) {
  const runtimes = (series['season/1']?.episodes ?? [])
    .map((episode) => positive(episode.runtime))
    .filter((minutes): minutes is number => !!minutes)
    .sort((a, b) => a - b);
  return (
    runtimes[Math.floor(runtimes.length / 2)] ??
    positive(series.episode_run_time?.[0]) ??
    positive(series.last_episode_to_air?.runtime)
  );
}

const tmdbKind = (type: MediaType) => (type === 'MOVIE' ? 'movie' : 'tv');
function tmdbUrl(path: string, params: Record<string, string>) {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) throw new Error('El catálogo de películas y series no está configurado');
  const search = new URLSearchParams({ api_key: apiKey, language: 'es-ES', ...params });
  return `https://api.themoviedb.org/3/${path}?${search}`;
}

const fetchTmdb = (type: MediaType, id: string | number) =>
  getJson<TmdbDetails>(
    tmdbUrl(`${tmdbKind(type)}/${id}`, {
      append_to_response: `watch/providers,translations,alternative_titles${type === 'SERIES' ? ',season/1' : ''}`,
    }),
  );

/**
 * Nombres de los episodios de una temporada, en orden. Se omite su número porque algunas series
 * cuentan de corrido (One Piece empieza la segunda temporada en el 62).
 */
export async function fetchEpisodeNames(showId: string, season: string): Promise<string[]> {
  const raw = await getJson<{ episodes?: { name?: string }[] }>(
    tmdbUrl(`tv/${showId}/season/${season}`, {}),
  );
  return (raw?.episodes ?? []).map((episode) => (episode.name ?? '').slice(0, 200));
}

function tmdbDetails(raw: TmdbDetails, type: MediaType): TitleDetails | null {
  const media = normalizeMedia(raw, type);
  if (!media) return null;
  const translated = (language: string) =>
    raw.translations?.translations
      ?.filter((translation) => translation.iso_639_1 === language)
      .map((translation) => plainText(translation.data?.overview))
      .find(Boolean);
  const spanish = plainText(raw.overview) ?? translated('es');
  const synopsis = spanish ?? translated('en');
  return {
    ...toDetails(media),
    synopsis,
    synopsisLanguage: synopsis ? (spanish ? 'es' : 'en') : undefined,
    ...(type === 'MOVIE'
      ? { runtimeMinutes: positive(raw.runtime) }
      : {
          episodeMinutes: episodeMinutes(raw),
          // La temporada 0 son los especiales; las anunciadas aún no tienen episodios.
          seasons: raw.seasons
            ?.filter((season) => season.season_number > 0 && season.episode_count > 0)
            .map((season) => ({ number: season.season_number, episodes: season.episode_count })),
        }),
    watch: tmdbWatch(raw['watch/providers']?.results?.ES),
  };
}

const tmdbNames = (item: TmdbSearchItem) =>
  [item.title, item.name, item.original_title, item.original_name].flatMap((name) => name || []);
const tmdbYear = (item: TmdbSearchItem) =>
  Number((item.release_date || item.first_air_date)?.slice(0, 4)) || undefined;

async function tmdbByTitle(query: DetailsQuery): Promise<TitleDetails | null> {
  const wanted = titleKey(query.title);
  const gap = (item: TmdbSearchItem) => yearGap(query.releaseYear, tmdbYear(item));
  const votes = (item: TmdbSearchItem) => item.vote_count ?? 0;
  const isNamed = (names: string[]) => names.some((name) => titleKey(name) === wanted);
  const checked = new Set<number>();

  const search = async (language: string, year?: number) => {
    const found = await getJson<{ results?: TmdbSearchItem[] }>(
      tmdbUrl(`search/${tmdbKind(query.type)}`, {
        query: query.title,
        language,
        ...(year && {
          [query.type === 'MOVIE' ? 'primary_release_year' : 'first_air_date_year']: String(year),
        }),
      }),
    );
    return found?.results ?? [];
  };

  // El año como filtro solo hace falta si no aparece entre los primeros resultados.
  for (const year of query.releaseYear ? [undefined, query.releaseYear] : [undefined]) {
    // Cada idioma ordena y nombra a su manera: «Parasite» solo sale arriba buscando en inglés.
    const [spanish, english] = await Promise.all([search('es-ES', year), search('en-US', year)]);
    const inEnglish = new Map(english.map((item) => [item.id, item]));
    const found = [
      ...spanish,
      ...english.filter((item) => !spanish.some((other) => other.id === item.id)),
    ];
    const names = (item: TmdbSearchItem) => [
      ...tmdbNames(item),
      ...tmdbNames(inEnglish.get(item.id) ?? item),
    ];
    // Con el mismo nombre y varios años de diferencia suele ser otra versión.
    const fitting = found.filter((item) => gap(item) <= 2);
    const exact = best(
      fitting.filter((item) => isNamed(names(item))),
      (item) => likelihood(votes(item), gap(item)),
    );
    const popular = best(fitting, votes);
    // Puede estar guardado con otro de sus nombres: se mira en las traducciones.
    if (!exact || (popular && votes(popular) > votes(exact) * 10)) {
      for (const item of [popular, fitting[0]]) {
        if (!item || checked.has(item.id)) continue;
        checked.add(item.id);
        const raw = await fetchTmdb(query.type, item.id);
        if (!raw) continue;
        const known = [
          ...tmdbNames(raw),
          ...(raw.translations?.translations ?? []).flatMap(
            ({ data }) => data?.title || data?.name || [],
          ),
          ...[
            ...(raw.alternative_titles?.titles ?? []),
            ...(raw.alternative_titles?.results ?? []),
          ].map(({ title }) => title),
        ];
        const similar =
          !exact &&
          !!query.releaseYear &&
          gap(item) <= 1 &&
          known.some((name) => overlaps(titleKey(name), wanted));
        if (isNamed(known) || similar) return tmdbDetails(raw, query.type);
      }
    }
    if (exact) {
      const raw = await fetchTmdb(query.type, exact.id);
      return raw && tmdbDetails(raw, query.type);
    }
  }
  return null;
}

/* ---------- IGDB: juegos ---------- */

interface IgdbGame {
  id: number;
  name: string;
  alternative_names?: { name: string }[];
  first_release_date?: number;
  total_rating_count?: number;
  summary?: string;
  platforms?: { name: string }[];
}
interface IgdbTimes {
  count?: number;
  hastily?: number;
  normally?: number;
  completely?: number;
}

async function queryIgdb<T>(endpoint: string, body: string): Promise<T> {
  const token = await getIGDBToken();
  if (!token) throw new Error('El catálogo de juegos no está disponible');
  const data = await getJson<T>(`https://api.igdb.com/v4/${endpoint}`, {
    method: 'POST',
    headers: {
      'Client-ID': process.env.IGDB_CLIENT_ID!,
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
    body,
  });
  if (!Array.isArray(data))
    throw new Error('El catálogo de juegos devolvió una respuesta no válida');
  return data as T;
}

/**
 * Son medias de pocas partidas y algunas no se sostienen (5.000 horas para completar un juego de
 * 100). Se omite lo que viene de una o dos respuestas o no encaja con el resto.
 */
function gameHours(times?: IgdbTimes): TitleDetails['hours'] {
  if (!times || (times.count ?? 0) < 3) return undefined;
  const hours = (seconds?: number) => {
    const value = Math.round((positive(seconds) ?? 0) / 3600);
    return value > 0 && value <= 1000 ? value : undefined;
  };
  const extras = hours(times.normally);
  const quick = hours(times.hastily);
  const main = quick && extras && quick * 10 < extras ? undefined : quick;
  const complete = hours(times.completely);
  const result = {
    main,
    extras: extras && extras >= (main ?? 0) ? extras : undefined,
    complete: complete && complete >= Math.max(main ?? 0, extras ?? 0) ? complete : undefined,
  };
  return result.main || result.extras || result.complete ? result : undefined;
}

async function igdbById(id: string): Promise<TitleDetails | null> {
  // `multiquery` cuenta como una sola petición de las cuatro por segundo que admite IGDB.
  const answers = await queryIgdb<{ name: string; result?: unknown[] }[]>(
    'multiquery',
    `query games "game" { fields name,summary,cover.url,first_release_date,genres.name,platforms.name; where id = ${id}; };
query game_time_to_beats "times" { fields count,hastily,normally,completely; where game_id = ${id}; };`,
  );
  const result = (name: string) => answers.find((answer) => answer.name === name)?.result?.[0];
  const game = result('game') as IgdbGame | undefined;
  const media = game && normalizeMedia(game, 'GAME');
  if (!media) return null;
  const synopsis = plainText(game.summary);
  return {
    ...toDetails(media),
    synopsis,
    synopsisLanguage: synopsis ? 'en' : undefined,
    platforms: game.platforms?.map(({ name }) => name.replace(' (Microsoft Windows)', '')),
    hours: gameHours(result('times') as IgdbTimes | undefined),
  };
}

async function igdbByTitle(query: DetailsQuery): Promise<TitleDetails | null> {
  const wanted = titleKey(query.title);
  const text = query.title.replace(/["\\;{}*]/g, ' ').trim();
  if (!text) return null;
  const games = await queryIgdb<IgdbGame[]>(
    'games',
    `search "${text}"; fields name,alternative_names.name,first_release_date,total_rating_count; limit 50;`,
  );
  const names = (game: IgdbGame) => [
    game.name,
    ...(game.alternative_names ?? []).map((alternative) => alternative.name),
  ];
  const gap = (game: IgdbGame) =>
    yearGap(
      query.releaseYear,
      game.first_release_date && new Date(game.first_release_date * 1000).getUTCFullYear(),
    );
  const score = (game: IgdbGame) => likelihood(game.total_rating_count, gap(game));
  const pick =
    best(
      games.filter((game) => names(game).some((name) => titleKey(name) === wanted)),
      score,
    ) ??
    best(
      games.filter(
        (game) =>
          query.releaseYear &&
          gap(game) <= 1 &&
          names(game).some((name) => overlaps(titleKey(name), wanted)),
      ),
      score,
    );
  return pick ? igdbById(String(pick.id)) : null;
}

/* ---------- Libros ---------- */

interface GoogleVolume {
  id: string;
  volumeInfo?: {
    title?: string;
    authors?: string[];
    description?: string;
    pageCount?: number;
    imageLinks?: object;
  };
}

function googleDetails(volume: GoogleVolume): TitleDetails | null {
  const media = normalizeMedia(volume, 'BOOK');
  if (!media) return null;
  const synopsis = plainText(volume.volumeInfo?.description);
  return {
    ...toDetails(media),
    synopsis,
    synopsisLanguage: guessLanguage(synopsis),
    pages: positive(volume.volumeInfo?.pageCount),
  };
}

const GUIDES = /gu[ií]a de lectura|resumen|study guide|summary|an[aá]lisis|\bpack\b|estuche/i;

/** `0` si no es el mismo libro; el nombre exacto vale más que el que lleva subtítulo. */
function bookTitleMatch(query: DetailsQuery, title: string, authors: string[]) {
  const known = !!query.author && authors.length > 0;
  if (known && !authors.some((author) => sameAuthor(author, query.author!))) return 0;
  if (GUIDES.test(title) && !GUIDES.test(query.title)) return 0;
  const wanted = titleKey(query.title);
  if (titleKey(title) === wanted) return 3;
  if (titleKey(withoutNotes(title)) === titleKey(withoutNotes(query.title))) return 2;
  // El subtítulo solo se perdona si además coincide quien lo escribe.
  const main = (text: string) => titleKey(text.split(/[:/]| [-–—] /)[0]);
  return known && (main(title) === wanted || main(query.title) === titleKey(title)) ? 1 : 0;
}

async function googleByTitle(query: DetailsQuery): Promise<TitleDetails | null> {
  const title = withoutNotes(query.title).replace(/"/g, ' ');
  const author = query.author?.replace(/"/g, ' ');
  for (const text of [
    `intitle:"${title}"${author ? ` inauthor:"${author}"` : ''}`,
    `${title} ${author ?? ''}`.trim(),
  ]) {
    const url = new URL('https://www.googleapis.com/books/v1/volumes');
    url.searchParams.set('q', text);
    url.searchParams.set('maxResults', '20');
    if (process.env.GOOGLE_BOOKS_API_KEY)
      url.searchParams.set('key', process.env.GOOGLE_BOOKS_API_KEY);
    const volumes = (await getJson<{ items?: GoogleVolume[] }>(url))?.items ?? [];
    const match = ({ volumeInfo: info }: GoogleVolume) =>
      bookTitleMatch(query, info?.title ?? '', info?.authors ?? []);
    const matches = volumes.filter(match);
    const lengths = matches
      .flatMap(({ volumeInfo: info }) => positive(info?.pageCount) ?? [])
      .sort((a, b) => a - b);
    const usual = lengths[Math.floor(lengths.length / 2)];
    // Muchas ediciones llegan casi vacías o son resúmenes: se prefiere la que tiene algo que
    // contar, en español y con un número de páginas parecido al de las demás.
    const pick = best(matches, (volume) => {
      const { description, pageCount, imageLinks } = volume.volumeInfo ?? {};
      return (
        match(volume) * 7 +
        (description ? 20 : 0) +
        (guessLanguage(plainText(description)) === 'es' ? 15 : 0) +
        (pageCount && Math.abs(pageCount - usual) <= usual * 0.3 ? 10 : 0) +
        (imageLinks ? 3 : 0)
      );
    });
    // La lista recorta la sinopsis y pierde los párrafos.
    if (pick) return googleDetails((await fetchGoogleVolume(pick.id, DAY)) ?? pick);
  }
  return null;
}

interface OpenLibraryDoc {
  key: string;
  title: string;
  author_name?: string[];
  first_publish_year?: number;
  cover_i?: number;
  number_of_pages_median?: number;
  subject?: string[];
}
interface OpenLibraryRecord {
  title?: string;
  description?: unknown;
  number_of_pages?: number;
  works?: { key?: string }[];
}

async function searchOpenLibrary(params: Record<string, string>): Promise<OpenLibraryDoc[]> {
  const url = new URL('https://openlibrary.org/search.json');
  url.search = String(
    new URLSearchParams({
      ...params,
      limit: '10',
      fields: 'key,title,author_name,first_publish_year,cover_i,number_of_pages_median,subject',
    }),
  );
  return (await getJson<{ docs?: OpenLibraryDoc[] }>(url))?.docs ?? [];
}

async function openLibraryById(id: string): Promise<TitleDetails | null> {
  const edition = id.startsWith('/books/')
    ? await getJson<OpenLibraryRecord>(`https://openlibrary.org${id}.json`)
    : undefined;
  if (edition === null) return null;
  const workKey = edition ? edition.works?.[0]?.key : id;
  const usable = !!workKey && ID_PATTERNS.openlibrary!.test(workKey);
  // El buscador da en una sola respuesta lo que la obra reparte entre autores y ediciones.
  const [work, docs] = await Promise.all([
    usable ? getJson<OpenLibraryRecord>(`https://openlibrary.org${workKey}.json`) : null,
    usable ? searchOpenLibrary({ q: `key:${workKey}` }).catch(() => []) : [],
  ]);
  const title = edition?.title ?? work?.title;
  if (!title) return null;
  const doc = docs[0];
  const synopsis = openLibraryText(edition?.description) ?? openLibraryText(work?.description);
  return {
    type: 'BOOK',
    provider: 'openlibrary',
    externalId: id,
    title,
    matchedBy: 'id',
    coverUrl: positive(doc?.cover_i)
      ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
      : undefined,
    releaseYear: doc?.first_publish_year,
    author: doc?.author_name?.[0],
    genres: doc?.subject?.slice(0, 5) ?? [],
    synopsis,
    synopsisLanguage: guessLanguage(synopsis),
    pages: positive(edition?.number_of_pages) ?? positive(doc?.number_of_pages_median),
  };
}

async function openLibraryByTitle(query: DetailsQuery): Promise<TitleDetails | null> {
  const docs = await searchOpenLibrary({
    title: withoutNotes(query.title),
    ...(query.author && { author: query.author }),
  });
  const match = (doc: OpenLibraryDoc) => bookTitleMatch(query, doc.title, doc.author_name ?? []);
  const pick = best(docs.filter(match), match);
  return pick && ID_PATTERNS.openlibrary!.test(pick.key) ? openLibraryById(pick.key) : null;
}

async function bookByTitle(query: DetailsQuery): Promise<TitleDetails | null> {
  try {
    return (await googleByTitle(query)) ?? (await openLibraryByTitle(query).catch(() => null));
  } catch (error) {
    const fallback = await openLibraryByTitle(query);
    // Sin Google no se puede afirmar que el libro no exista: mejor que se pueda reintentar.
    if (!fallback) throw error;
    return fallback;
  }
}

/* ---------- Ficha ---------- */

async function byId(query: DetailsQuery): Promise<TitleDetails | null> {
  const { provider, externalId, type } = query;
  if (!externalId) return null;
  switch (provider) {
    case 'tmdb': {
      const raw = await fetchTmdb(type, externalId);
      return raw && tmdbDetails(raw, type);
    }
    case 'igdb':
      return igdbById(externalId);
    case 'google-books': {
      const volume = await fetchGoogleVolume(externalId, DAY);
      return volume ? googleDetails(volume) : null;
    }
    case 'openlibrary':
      return openLibraryById(externalId);
    default:
      return null;
  }
}

/**
 * Lo mismo que daría la búsqueda, a partir del identificador. Se valida aquí porque llega de un
 * asistente; `undefined` si no es de ese catálogo o ya no existe.
 */
export async function findInCatalog(
  type: MediaType,
  provider: MediaProvider,
  id: string,
): Promise<MediaResult | undefined> {
  const query = parseDetailsQuery(new URLSearchParams({ type, title: id, provider, id }));
  const details = query && (await byId(query));
  if (!details) return undefined;
  const { title, coverUrl, author, releaseYear: year, genres } = details;
  return { type, provider, externalId: id, title, coverUrl, author, year, genres };
}

/** Ficha de un título ya validado con `parseDetailsQuery`; `null` si ningún catálogo lo tiene. */
export async function fetchDetails(query: DetailsQuery): Promise<TitleDetails | null> {
  const known = await byId(query);
  if (known) return known;
  if (!titleKey(query.title)) return null;
  const found =
    query.type === 'BOOK'
      ? await bookByTitle(query)
      : query.type === 'GAME'
        ? await igdbByTitle(query)
        : await tmdbByTitle(query);
  return found && { ...found, matchedBy: 'title' };
}
