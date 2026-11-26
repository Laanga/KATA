import { NextRequest } from 'next/server';
import { createSearchHandler } from '@/lib/api/searchHandler';
import { searchBooks } from '@/lib/api/catalog';

export async function GET(request: NextRequest) {
  return createSearchHandler(request, {
    errorMessage: 'No pudimos buscar libros. Inténtalo de nuevo.',
    fetchFn: searchBooks,
  });
}
