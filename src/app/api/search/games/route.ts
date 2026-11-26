import { NextRequest } from 'next/server';
import { createSearchHandler } from '@/lib/api/searchHandler';
import { searchGames } from '@/lib/api/catalog';

export async function GET(request: NextRequest) {
  return createSearchHandler(request, {
    errorMessage: 'Failed to search games',
    fetchFn: searchGames,
  });
}
