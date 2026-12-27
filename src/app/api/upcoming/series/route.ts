import { providerFetch } from '@/lib/api/providerFetch';
import type { TMDBGenre, TMDBSeries } from '@/types/api';
import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api/authorize';
import { isReadableTitle } from '@/lib/media/results';

export async function GET(request: NextRequest) {
  const denied = await authorizeApi();
  if (denied) return denied;

  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: 'TMDB API Key missing' }, { status: 500 });
  }

  const searchParams = request.nextUrl.searchParams;
  const period = searchParams.get('period') || 'month';
  const genre = searchParams.get('genre');

  const now = new Date();
  let daysToAdd: number;

  switch (period) {
    case 'week':
      daysToAdd = 7;
      break;
    case 'quarter':
      daysToAdd = 90;
      break;
    case 'month':
    default:
      daysToAdd = 30;
      break;
  }

  const dateTo = new Date(now.getTime() + daysToAdd * 24 * 60 * 60 * 1000);

  try {
    const discoverUrl = new URL('https://api.themoviedb.org/3/discover/tv');
    discoverUrl.searchParams.set('api_key', apiKey);
    discoverUrl.searchParams.set('language', 'es-ES');
    discoverUrl.searchParams.set('first_air_date.gte', now.toISOString().split('T')[0]);
    discoverUrl.searchParams.set('first_air_date.lte', dateTo.toISOString().split('T')[0]);
    discoverUrl.searchParams.set('sort_by', 'popularity.desc');
    discoverUrl.searchParams.set('page', '1');

    // Filtrar por género si se especifica
    if (genre && genre !== 'ALL') {
      discoverUrl.searchParams.set('with_genres', genre);
    }

    // Próximos estrenos y géneros en paralelo; ambos cambian poco y se cachean en el servidor.
    const [response, genresResponse] = await Promise.all([
      providerFetch(discoverUrl.toString(), { next: { revalidate: 3600 } }),
      providerFetch(`https://api.themoviedb.org/3/genre/tv/list?api_key=${apiKey}&language=es-ES`, {
        next: { revalidate: 86400 },
      }).catch(() => null),
    ]);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('TMDB API Error:', errorText);
      return NextResponse.json({ error: 'TMDB API request failed' }, { status: 500 });
    }

    const data = await response.json();

    const genresData = genresResponse?.ok ? await genresResponse.json() : { genres: [] };
    const availableGenres = (genresData.genres || []).map((g: TMDBGenre) => ({
      id: g.id,
      name: g.name,
    }));

    return NextResponse.json({
      results: (data.results || []).filter(
        (item: TMDBSeries) => item.poster_path && isReadableTitle(item.name),
      ),
      availableGenres,
    });
  } catch (error) {
    console.error('Error fetching series:', error);
    return NextResponse.json({ error: 'Failed to fetch series' }, { status: 500 });
  }
}
