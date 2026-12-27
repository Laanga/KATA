import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { fetchDetails, parseDetailsQuery, plainText } from '@/lib/api/details';
import { GET } from '@/app/api/details/route';
import { GET as getSeason } from '@/app/api/details/season/route';

const authorize = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/authorize', () => ({ authorizeApi: authorize }));

type Handler = (url: URL, init?: RequestInit) => unknown;
/** Responde según la dirección; un `Response` se devuelve tal cual y `undefined` es un 404. */
function mockCatalog(handler: Handler) {
  const fetch = vi.fn(async (input: string | URL, init?: RequestInit) => {
    const url = new URL(input);
    if (url.hostname === 'id.twitch.tv')
      return Response.json({ access_token: 'token', expires_in: 3600 });
    const body = handler(url, init);
    if (body instanceof Response) return body;
    return body === undefined ? new Response('{}', { status: 404 }) : Response.json(body);
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}
const query = (params: Record<string, string>) => parseDetailsQuery(new URLSearchParams(params))!;

beforeEach(() => {
  authorize.mockResolvedValue(null);
  vi.stubEnv('TMDB_API_KEY', 'tmdb-key');
  vi.stubEnv('IGDB_CLIENT_ID', 'igdb-id');
  vi.stubEnv('IGDB_CLIENT_SECRET', 'igdb-secret');
  vi.stubEnv('GOOGLE_BOOKS_API_KEY', '');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

/* ---------- Validación ---------- */

it('requires a known type, a title and a known provider', () => {
  const parse = (params: Record<string, string>) => parseDetailsQuery(new URLSearchParams(params));
  expect(parse({ title: 'Dune' })).toBeNull();
  expect(parse({ type: 'PODCAST', title: 'Dune' })).toBeNull();
  expect(parse({ type: 'MOVIE', title: '   ' })).toBeNull();
  expect(parse({ type: 'MOVIE', title: 'Dune', provider: 'constructor', id: '1' })).toBeNull();
  expect(parse({ type: 'MOVIE', title: 'Dune', provider: 'tmdb', id: '841' })).toMatchObject({
    provider: 'tmdb',
    externalId: '841',
  });
});

it.each([
  ['MOVIE', 'tmdb', '841/../../account'],
  ['MOVIE', 'tmdb', '841?x=1'],
  ['MOVIE', 'igdb', '841'],
  ['GAME', 'igdb', '1; fields *'],
  ['GAME', 'rawg', '3498'],
  ['BOOK', 'google-books', 'abc/../def'],
  ['BOOK', 'openlibrary', '/works/../search'],
  ['BOOK', 'openlibrary', '/authors/OL1A'],
])('drops an id that does not fit its provider (%s %s %s)', (type, provider, id) => {
  const parsed = query({ type, title: 'Dune', provider, id });
  expect(parsed.provider).toBeUndefined();
  expect(parsed.externalId).toBeUndefined();
});

it('ignores an unusable year and limits the text', () => {
  const parsed = query({ type: 'BOOK', title: `a\u0000${'b'.repeat(500)}`, year: '20x4' });
  expect(parsed.releaseYear).toBeUndefined();
  expect(parsed.title).toHaveLength(200);
  expect(parsed.title).not.toContain('\u0000');
});

/* ---------- Texto ---------- */

it('turns HTML into plain text and keeps the paragraphs', () => {
  expect(
    plainText(
      '<p><b>Uno</b> &amp; dos</p><script>alert(1)</script><p>Tres<br>cuatro&nbsp;&#8230; &#x41;</p>',
    ),
  ).toBe('Uno & dos\n\nTres\ncuatro … A');
  expect(plainText('3 < 5 y 7 > 2')).toBe('3 < 5 y 7 > 2');
  expect(plainText('<p> </p>')).toBeUndefined();
  expect(plainText({ value: 'x' })).toBeUndefined();
  expect(plainText('palabra '.repeat(2000))!.length).toBeLessThanOrEqual(5001);
});

/* ---------- TMDB ---------- */

const film = {
  id: 27205,
  title: 'Origen',
  original_title: 'Inception',
  release_date: '2010-07-15',
  poster_path: '/a.jpg',
  overview: 'Un ladrón entra en los sueños.',
  runtime: 148,
  genres: [{ id: 28, name: 'Acción' }],
  'watch/providers': {
    results: {
      ES: {
        link: 'https://www.themoviedb.org/movie/27205/watch?locale=ES',
        flatrate: [
          {
            provider_name: 'Netflix Standard with Ads',
            logo_path: '/ads.png',
            display_priority: 9,
          },
          { provider_name: 'Netflix', logo_path: '/n.png', display_priority: 1 },
          { provider_name: 'SkyShowtime', logo_path: '/s.png', display_priority: 3 },
          { provider_name: 'Sky Showtime Amazon Channel', logo_path: '/s2.png' },
          { provider_name: 'MGM Plus Amazon Channel', logo_path: '../x', display_priority: 5 },
        ],
        buy: [{ provider_name: 'Rakuten TV', logo_path: '/r.png' }],
      },
      US: { flatrate: [{ provider_name: 'Hulu' }] },
    },
  },
};

it('normalises a film with its Spanish watch options and no duplicates', async () => {
  const fetch = mockCatalog(() => film);
  const details = await fetchDetails(
    query({ type: 'MOVIE', title: 'Origen', provider: 'tmdb', id: '27205' }),
  );
  expect(details).toMatchObject({
    matchedBy: 'id',
    title: 'Origen',
    releaseYear: 2010,
    runtimeMinutes: 148,
    genres: ['Acción'],
    synopsisLanguage: 'es',
    coverUrl: 'https://image.tmdb.org/t/p/w500/a.jpg',
  });
  expect(details!.watch!.subscription).toEqual([
    { name: 'Netflix', logoUrl: 'https://image.tmdb.org/t/p/w92/n.png' },
    { name: 'SkyShowtime', logoUrl: 'https://image.tmdb.org/t/p/w92/s.png' },
    { name: 'MGM Plus Amazon Channel', logoUrl: undefined },
  ]);
  expect(details!.watch!.rent).toEqual([]);
  expect(details!.watch!.buy).toHaveLength(1);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls[0][1]).toMatchObject({ next: { revalidate: 86400 } });
});

it('falls back to the English synopsis and leaves the specials out', async () => {
  mockCatalog(() => ({
    id: 1396,
    name: 'Serie',
    first_air_date: '2008-01-20',
    overview: '',
    translations: {
      translations: [{ iso_639_1: 'en', data: { overview: 'A chemistry teacher.' } }],
    },
    seasons: [
      { season_number: 0, episode_count: 9 },
      { season_number: 1, episode_count: 7 },
      { season_number: 2, episode_count: 0 },
    ],
    'season/1': { episodes: [{ runtime: 59 }, { runtime: 48 }, { runtime: 47 }] },
    last_episode_to_air: { runtime: 90 },
  }));
  const details = await fetchDetails(
    query({ type: 'SERIES', title: 'Serie', provider: 'tmdb', id: '1396' }),
  );
  expect(details).toMatchObject({
    synopsis: 'A chemistry teacher.',
    synopsisLanguage: 'en',
    seasons: [{ number: 1, episodes: 7 }],
    episodeMinutes: 48,
  });
  expect(details!.watch).toBeUndefined();
});

it('chooses between equal titles by year and says it was found by name', async () => {
  const versions = [
    { id: 1, title: 'Dune', release_date: '2021-09-15', vote_count: 12000 },
    { id: 2, title: 'Dune', release_date: '1984-12-14', vote_count: 3000 },
  ];
  mockCatalog((url) =>
    url.pathname.includes('/search/')
      ? { results: versions }
      : versions.find(({ id }) => url.pathname.endsWith(`/${id}`)),
  );
  const old = await fetchDetails(query({ type: 'MOVIE', title: 'dune', year: '1984' }));
  expect(old).toMatchObject({ externalId: '2', matchedBy: 'title' });
  expect(await fetchDetails(query({ type: 'MOVIE', title: 'Dune' }))).toMatchObject({
    externalId: '1',
  });
  // Un año muy distinto es otra película: mejor ninguna que una equivocada.
  expect(await fetchDetails(query({ type: 'MOVIE', title: 'Dune', year: '2000' }))).toBeNull();
});

it('recognises a title saved with one of its other names', async () => {
  const series = { id: 1429, name: 'Ataque a los titanes', first_air_date: '2013-04-07' };
  mockCatalog((url) =>
    url.pathname.includes('/search/')
      ? { results: [series] }
      : { ...series, alternative_titles: { results: [{ title: 'Attack on Titan' }] } },
  );
  expect(await fetchDetails(query({ type: 'SERIES', title: 'Attack on Titan' }))).toMatchObject({
    externalId: '1429',
  });
  expect(await fetchDetails(query({ type: 'SERIES', title: 'Titanes en acción' }))).toBeNull();
});

it('looks a title up by name when its id no longer exists', async () => {
  mockCatalog((url) =>
    url.pathname.includes('/search/')
      ? { results: [film] }
      : url.pathname.endsWith('/27205')
        ? film
        : undefined,
  );
  const details = await fetchDetails(
    query({ type: 'MOVIE', title: 'Origen', provider: 'tmdb', id: '999' }),
  );
  expect(details).toMatchObject({ externalId: '27205', matchedBy: 'title' });
});

/* ---------- IGDB ---------- */

const game = {
  id: 119171,
  name: "Baldur's Gate III",
  first_release_date: 1691020800,
  summary: 'Gather your party.',
  platforms: [{ name: 'PC (Microsoft Windows)' }, { name: 'PlayStation 5' }],
  cover: { url: '//images.igdb.com/igdb/image/upload/t_thumb/a.jpg' },
};
const igdb = (times: object, games: object[] = [game]): Handler => {
  return (url) =>
    url.pathname.endsWith('/multiquery')
      ? [
          { name: 'game', result: [game] },
          { name: 'times', result: [times] },
        ]
      : games;
};

it('reads a game and its hours in a single request', async () => {
  const fetch = mockCatalog(
    igdb({ count: 30, hastily: 126 * 3600, normally: 132 * 3600, completely: 18810189 }),
  );
  const details = await fetchDetails(
    query({ type: 'GAME', title: 'x', provider: 'igdb', id: '119171' }),
  );
  expect(details).toMatchObject({
    synopsisLanguage: 'en',
    platforms: ['PC', 'PlayStation 5'],
    coverUrl: 'https://images.igdb.com/igdb/image/upload/t_cover_big/a.jpg',
  });
  // 5.225 horas para completarlo no es creíble.
  expect(details!.hours).toEqual({ main: 126, extras: 132, complete: undefined });
  const calls = fetch.mock.calls.filter(([url]) => String(url).includes('igdb.com'));
  expect(calls).toHaveLength(1);
  expect(calls[0][1]!.body).toContain('where game_id = 119171;');
});

it('ignores hours that come from one or two answers', async () => {
  mockCatalog(igdb({ count: 1, normally: 28800 }));
  const details = await fetchDetails(
    query({ type: 'GAME', title: 'x', provider: 'igdb', id: '119171' }),
  );
  expect(details!.hours).toBeUndefined();
});

it('treats RAWG as a name lookup, matches alternative names and cannot be injected', async () => {
  const fetch = mockCatalog(
    igdb({}, [
      { id: 5, name: "Baldur's Gate 3: Collector's Edition" },
      { ...game, alternative_names: [{ name: "Baldur's Gate 3" }] },
    ]),
  );
  const details = await fetchDetails(
    query({ type: 'GAME', title: "Baldur's Gate 3", provider: 'rawg', id: '324997' }),
  );
  expect(details).toMatchObject({ provider: 'igdb', externalId: '119171', matchedBy: 'title' });

  await fetchDetails(query({ type: 'GAME', title: 'a"; fields *; where id = 1; search "b' }));
  const search = fetch.mock.calls.map(([, init]) => String(init?.body)).at(-1)!;
  expect(search.match(/"/g)).toHaveLength(2);
  expect(search.match(/;/g)).toHaveLength(3);
});

/* ---------- Libros ---------- */

const volume = (id: string, info: object) => ({ id, volumeInfo: info });

it('cleans a Google Books volume and detects the language of its synopsis', async () => {
  mockCatalog(() =>
    volume('QeYF9kTMypgC', {
      title: 'El nombre del viento',
      authors: ['Patrick Rothfuss'],
      publishedDate: '2011-11-18',
      pageCount: 880,
      language: 'en',
      categories: ['Fiction / Fantasy / Epic'],
      description:
        '<p>En una posada un hombre se dispone a relatar</p><p>la historia de su vida.</p>',
    }),
  );
  expect(
    await fetchDetails(
      query({ type: 'BOOK', title: 'x', provider: 'google-books', id: 'QeYF9kTMypgC' }),
    ),
  ).toMatchObject({
    pages: 880,
    genres: ['Fiction'],
    synopsisLanguage: 'es',
    synopsis: 'En una posada un hombre se dispone a relatar\n\nla historia de su vida.',
  });
});

it('prefers the right author and an edition with something to tell', async () => {
  const volumes = [
    volume('guide', { title: 'Nada (Guía de lectura)', authors: ['Carmen Laforet'] }),
    volume('other', {
      title: 'Nada',
      authors: ['Janne Teller'],
      description: 'Otra',
      pageCount: 9,
    }),
    volume('empty', { title: 'Nada', authors: ['Carmen Laforet'] }),
    volume('good', {
      title: 'Nada',
      authors: ['C. Laforet'],
      description: 'Texto',
      pageCount: 300,
    }),
  ];
  mockCatalog((url) =>
    url.pathname.endsWith('/volumes')
      ? { items: volumes }
      : volumes.find(({ id }) => url.pathname.endsWith(`/${id}`)),
  );
  const book = { type: 'BOOK', title: 'Nada' };
  expect(await fetchDetails(query({ ...book, author: 'Carmen Laforet' }))).toMatchObject({
    externalId: 'good',
    matchedBy: 'title',
  });
  expect(await fetchDetails(query({ ...book, author: 'Stephen King' }))).toBeNull();
});

it('reads an Open Library work whose description is an object', async () => {
  mockCatalog((url) =>
    url.pathname === '/search.json'
      ? {
          docs: [
            {
              key: '/works/OL45804W',
              title: 'Fantastic Mr Fox',
              author_name: ['Roald Dahl'],
              first_publish_year: 1970,
              number_of_pages_median: 96,
            },
          ],
        }
      : {
          title: 'Fantastic Mr Fox',
          description: {
            value:
              'The fox is the hero of [the book](https://x.y). ([source][1])\r\n\r\n[1]: https://x.y\r\n----------\r\nAlso in: z',
          },
        },
  );
  expect(
    await fetchDetails(
      query({ type: 'BOOK', title: 'x', provider: 'openlibrary', id: '/works/OL45804W' }),
    ),
  ).toMatchObject({
    author: 'Roald Dahl',
    pages: 96,
    synopsis: 'The fox is the hero of the book.',
    synopsisLanguage: 'en',
  });
});

it('uses Open Library when Google fails, and reports the failure if neither has it', async () => {
  let docs: object[] = [{ key: '/works/OL1W', title: 'Nada', author_name: ['Carmen Laforet'] }];
  mockCatalog((url) =>
    url.hostname === 'www.googleapis.com'
      ? new Response('{}', { status: 429 })
      : url.pathname === '/search.json'
        ? { docs }
        : { title: 'Nada' },
  );
  expect(await fetchDetails(query({ type: 'BOOK', title: 'Nada' }))).toMatchObject({
    provider: 'openlibrary',
  });
  docs = [];
  await expect(fetchDetails(query({ type: 'BOOK', title: 'Nada' }))).rejects.toThrow('429');
});

/* ---------- Ruta ---------- */

const call = (search: string) => GET(new NextRequest(`https://kata.test/api/details?${search}`));

it('checks the session first and never lets the answer be stored', async () => {
  const fetch = mockCatalog(() => film);
  authorize.mockResolvedValueOnce(Response.json({}, { status: 401 }));
  expect((await call('type=MOVIE&title=Origen')).status).toBe(401);
  expect(fetch).not.toHaveBeenCalled();
  expect((await call('type=MOVIE')).status).toBe(400);

  const response = await call('type=MOVIE&title=Origen&provider=tmdb&id=27205');
  expect(response.status).toBe(200);
  expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  expect((await response.json()).details.title).toBe('Origen');
});

it('answers null without a match and hides the cause of a failure', async () => {
  mockCatalog(() => ({ results: [] }));
  expect(await (await call('type=MOVIE&title=Nada')).json()).toEqual({ details: null });

  vi.spyOn(console, 'error').mockImplementation(() => {});
  mockCatalog(() => new Response('secreto', { status: 500 }));
  const failed = await call('type=MOVIE&title=Nada');
  expect(failed.status).toBe(502);
  expect(await failed.text()).not.toMatch(/secreto|tmdb-key/);
});

it('une las frases partidas por saltos de línea y conserva los párrafos', () => {
  expect(
    plainText('Dominado por su\nmadre, toma una decisión en su vida,\npara siempre.\n\nOtro.'),
  ).toBe('Dominado por su madre, toma una decisión en su vida, para siempre.\n\nOtro.');
});

it('gives the episode names of a season and rejects anything that is not a number', async () => {
  const season = (search: string) =>
    getSeason(new NextRequest(`https://kata.test/api/details/season?${search}`));
  const fetch = mockCatalog((url) =>
    url.pathname === '/3/tv/1399/season/2'
      ? { episodes: [{ episode_number: 62, name: 'El Norte no olvida' }, {}] }
      : undefined,
  );
  const response = await season('id=1399&season=2');
  expect(await response.json()).toEqual({ episodes: ['El Norte no olvida', ''] });
  expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  fetch.mockClear();
  for (const search of ['id=1399', 'id=../x&season=1', 'id=1399&season=1/x', 'id=0&season=1'])
    expect((await season(search)).status).toBe(400);
  authorize.mockResolvedValueOnce(Response.json({}, { status: 401 }));
  expect((await season('id=1399&season=2')).status).toBe(401);
  expect(fetch).not.toHaveBeenCalled();
});
