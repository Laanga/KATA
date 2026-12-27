import { providerFetch } from './providerFetch';
import { getIGDBToken } from './igdb';
import { normalizeResponse, type MediaResult } from '@/lib/media/results';
import type { MediaType } from '@/types/media';
import type {
  GoogleBookVolume,
  OpenLibraryWork,
  TMDBGenre,
  TMDBMovie,
  TMDBSeries,
} from '@/types/api';

/** Búsqueda en TMDB con los nombres de género añadidos a cada resultado. */
export async function searchTmdb(kind: 'movie' | 'tv', query: string, apiKey: string) {
  // Búsqueda y lista de géneros en paralelo (la lista se cachea un día).
  const [searchResponse, genresResponse] = await Promise.all([
    providerFetch(
      `https://api.themoviedb.org/3/search/${kind}?api_key=${apiKey}&query=${encodeURIComponent(query)}&language=es-ES&page=1`,
      { next: { revalidate: 3600 } },
    ),
    providerFetch(
      `https://api.themoviedb.org/3/genre/${kind}/list?api_key=${apiKey}&language=es-ES`,
      { next: { revalidate: 86400 } },
    ).catch(() => null),
  ]);

  if (!searchResponse.ok) throw new Error('TMDB API request failed');

  const searchData = await searchResponse.json();

  const genresData = genresResponse?.ok ? await genresResponse.json() : { genres: [] };
  const genreMap = new Map((genresData.genres as TMDBGenre[]).map((g) => [g.id, g.name]));

  const enrichedResults = (searchData.results || []).map((item: TMDBMovie | TMDBSeries) => ({
    ...item,
    genre_names: item.genre_ids?.map((id: number) => genreMap.get(id)).filter(Boolean) || [],
  }));

  return Response.json({ ...searchData, results: enrichedResults });
}

function sanitizeGameQuery(query: string): string {
  return query
    .replace(/["';`\\]/g, '')
    .trim()
    .slice(0, 100);
}

export async function searchGames(query: string) {
  const sanitizedQuery = sanitizeGameQuery(query);
  const accessToken = await getIGDBToken();
  if (!accessToken) throw new Error('El catálogo de juegos no está disponible');
  const clientId = process.env.IGDB_CLIENT_ID!;

  if (sanitizedQuery.length < 1) {
    throw new Error('Query must be at least 1 character after sanitization');
  }

  const igdb = (body: string) =>
    providerFetch('https://api.igdb.com/v4/games', {
      method: 'POST',
      headers: {
        'Client-ID': clientId,
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
      body,
      next: { revalidate: 3600 },
    });
  // `search` no entiende nombres a medias («zeld») y ordena sin contar la fama («mario»): sirve de
  // apoyo. La otra mira también los nombres alternativos, que es donde están «GTA» o «Pokemon».
  const [strictResults, broadResults] = await Promise.all([
    igdb(
      `search "${sanitizedQuery}"; fields name, cover.url, first_release_date, summary, rating, genres.name; where cover != null; limit 10;`,
    ),
    igdb(
      `fields name, cover.url, first_release_date, summary, rating, genres.name; where (name ~ *"${sanitizedQuery}"* | alternative_names.name ~ *"${sanitizedQuery}"*) & cover != null; sort total_rating_count desc; limit 20;`,
    ),
  ]);

  if (!strictResults.ok || !broadResults.ok) {
    const errorText = strictResults.ok ? await broadResults.text() : await strictResults.text();
    console.error('IGDB API Error:', strictResults.status, errorText);
    throw new Error(`IGDB API request failed: ${strictResults.status} ${errorText}`);
  }

  const strictData = await strictResults.json();
  const broadData = await broadResults.json();

  const seenIds = new Set();
  const mergedResults: { id: number; name?: string }[] = [];
  for (const game of [...(broadData || []), ...(strictData || [])]) {
    if (!seenIds.has(game.id)) {
      seenIds.add(game.id);
      mergedResults.push(game);
    }
  }
  // El que se llama justo así no puede quedarse fuera del corte por ser poco conocido.
  const wanted = sanitizedQuery.toLocaleLowerCase();
  const exact = (game: { name?: string }) => Number(game.name?.toLocaleLowerCase() === wanted);
  mergedResults.sort((a, b) => exact(b) - exact(a));

  return Response.json(mergedResults.slice(0, 20));
}

export async function searchBooks(query: string) {
  const url = new URL('https://www.googleapis.com/books/v1/volumes');
  url.searchParams.set('q', query);
  url.searchParams.set('maxResults', '20');
  if (process.env.GOOGLE_BOOKS_API_KEY)
    url.searchParams.set('key', process.env.GOOGLE_BOOKS_API_KEY);
  try {
    const response = await providerFetch(url, { next: { revalidate: 3600 } });
    if (response.ok) {
      const data = await response.json();
      return Response.json({
        items: (data.items || []).map((item: GoogleBookVolume) => ({
          ...item,
          volumeInfo: { ...item.volumeInfo, genre_names: item.volumeInfo?.categories || [] },
        })),
      });
    }
  } catch {
    /* Fall back to Open Library if Google is unavailable. */
  }
  const fallback = new URL('https://openlibrary.org/search.json');
  fallback.searchParams.set('q', query);
  fallback.searchParams.set('limit', '20');
  fallback.searchParams.set('fields', 'key,title,author_name,first_publish_year,cover_i,subject');
  const response = await providerFetch(fallback, { next: { revalidate: 3600 } });
  if (!response.ok) throw new Error('Book providers unavailable');
  const data = await response.json();
  return Response.json({
    items: (data.docs || []).map((book: OpenLibraryWork) => ({
      id: book.key,
      provider: 'openlibrary',
      volumeInfo: {
        title: book.title,
        authors: book.author_name,
        publishedDate: book.first_publish_year?.toString(),
        categories: book.subject?.slice(0, 5),
        imageLinks: book.cover_i
          ? { thumbnail: `https://covers.openlibrary.org/b/id/${book.cover_i}-M.jpg` }
          : undefined,
      },
    })),
  });
}

/** Volumen de Google Books tal como llega, con los géneros sin sus subcategorías. */
export async function fetchGoogleVolume(id: string, revalidate = 3600) {
  const url = new URL(`https://www.googleapis.com/books/v1/volumes/${encodeURIComponent(id)}`);
  if (process.env.GOOGLE_BOOKS_API_KEY)
    url.searchParams.set('key', process.env.GOOGLE_BOOKS_API_KEY);
  const response = await providerFetch(url, { next: { revalidate } });
  if (!response.ok) return undefined;
  const { volumeInfo, ...book } = await response.json();
  const genres = (volumeInfo?.categories ?? []).map((name: string) => name.split(' / ')[0]);
  return { ...book, volumeInfo: { ...volumeInfo, genre_names: [...new Set(genres)] } };
}

/** Búsqueda normalizada en el catálogo del tipo indicado, para uso en servidor. */
export async function searchCatalog(type: MediaType, query: string): Promise<MediaResult[]> {
  const q = query.trim().slice(0, 100);
  if (!q) return [];
  let response: Response;
  if (type === 'MOVIE' || type === 'SERIES') {
    const apiKey = process.env.TMDB_API_KEY;
    if (!apiKey) throw new Error('El catálogo de películas y series no está configurado');
    response = await searchTmdb(type === 'MOVIE' ? 'movie' : 'tv', q, apiKey);
  } else if (type === 'GAME') {
    response = await searchGames(q);
  } else {
    response = await searchBooks(q);
  }
  return normalizeResponse(await response.json(), type);
}
