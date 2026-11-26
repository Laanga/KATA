import { NextRequest } from 'next/server';
import { createSearchHandler } from '@/lib/api/searchHandler';
import { searchTmdb } from '@/lib/api/catalog';

export async function GET(request: NextRequest) {
  return createSearchHandler(request, {
    apiKeyName: 'TMDB_API_KEY',
    errorMessage: 'Failed to search movies',
    fetchFn: async (query, apiKey) => {
      if (!apiKey) throw new Error('TMDB API Key missing');
      return searchTmdb('movie', query, apiKey);
    },
  });
}
