import { providerFetch } from '@/lib/api/providerFetch';
import type { GoogleBookVolume, OpenLibraryWork } from '@/types/api';
import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api/authorize';
import { isReadableTitle } from '@/lib/media/results';

export async function GET(request: NextRequest) {
  const denied = await authorizeApi();
  if (denied) return denied;

  const searchParams = request.nextUrl.searchParams;
  const genre = searchParams.get('genre');
  const period = searchParams.get('period') || 'month';

  // Para libros, usamos el período para determinar qué tan recientes deben ser
  let yearsBack: number;
  switch (period) {
    case 'week':
      yearsBack = 0; // Solo este año
      break;
    case 'quarter':
      yearsBack = 2; // Últimos 2 años
      break;
    case 'month':
    default:
      yearsBack = 1; // Último año
      break;
  }

  const currentYear = new Date().getFullYear();
  const minYear = currentYear - yearsBack;

  // Open Library ordena por lectores; Google Books solo por fecha, y ahí apenas hay libros conocidos.
  let results: GoogleBookVolume[] = [];
  try {
    results = await fetchFromOpenLibrary(minYear, currentYear, genre);
  } catch (error) {
    console.error('Error fetching from Open Library:', error);
  }
  if (!results.length) results = await fetchFromGoogleBooks(minYear, currentYear, genre);
  if (!results.length)
    return NextResponse.json(
      { error: 'El catálogo de libros no está disponible. Inténtalo de nuevo.' },
      { status: 502 },
    );

  return NextResponse.json({ results, availableGenres: getBookGenres() });
}

async function fetchFromGoogleBooks(
  minYear: number,
  maxYear: number,
  genre?: string | null,
): Promise<GoogleBookVolume[]> {
  const apiKey = process.env.GOOGLE_BOOKS_API_KEY;

  // Determinar queries según género
  let queries: string[];

  if (genre && genre !== 'ALL') {
    // Buscar por el género específico
    queries = [`subject:"${genre.toLowerCase().replaceAll('_', ' ')}"`];
  } else {
    // Queries variadas para obtener diversidad
    queries = [
      'subject:fiction',
      'subject:thriller',
      'subject:fantasy',
      'subject:mystery',
      'subject:romance',
      'subject:"science fiction"',
    ];
  }

  try {
    const allResults: GoogleBookVolume[] = [];

    await Promise.all(
      queries.slice(0, 3).map(async (query) => {
        const googleUrl = new URL('https://www.googleapis.com/books/v1/volumes');
        googleUrl.searchParams.set('q', query);
        googleUrl.searchParams.set('orderBy', 'newest');
        googleUrl.searchParams.set('printType', 'books');
        googleUrl.searchParams.set('maxResults', '20');
        // No restringir idioma para obtener más resultados

        if (apiKey) {
          googleUrl.searchParams.set('key', apiKey);
        }

        const response = await providerFetch(googleUrl.toString(), { next: { revalidate: 3600 } });

        if (response.ok) {
          const data = await response.json();

          const filtered = (data.items || [])
            .filter((book: GoogleBookVolume) => {
              const publishedDate = book.volumeInfo?.publishedDate;
              if (!publishedDate) return false;
              const pubYear = parseInt(publishedDate.substring(0, 4));
              return pubYear >= minYear && pubYear <= maxYear;
            })
            .filter((book: GoogleBookVolume) => {
              // Debe tener imagen
              return (
                book.volumeInfo?.imageLinks?.thumbnail ||
                book.volumeInfo?.imageLinks?.smallThumbnail
              );
            });

          allResults.push(...filtered);
        }
      }),
    );

    // Eliminar duplicados por ID
    const uniqueResults = Array.from(new Map(allResults.map((book) => [book.id, book])).values());

    // Ordenar por fecha de publicación (más reciente primero)
    const sortedResults = uniqueResults
      .sort((a: GoogleBookVolume, b: GoogleBookVolume) => {
        const dateA = a.volumeInfo?.publishedDate || '';
        const dateB = b.volumeInfo?.publishedDate || '';
        return dateB.localeCompare(dateA);
      })
      .slice(0, 30);

    return sortedResults.map((book: GoogleBookVolume) => ({
      id: book.id,
      volumeInfo: book.volumeInfo,
    }));
  } catch (error) {
    console.error('Error fetching from Google Books:', error);
    return [];
  }
}

async function fetchFromOpenLibrary(
  minYear: number,
  maxYear: number,
  genre?: string | null,
): Promise<GoogleBookVolume[]> {
  // El mínimo de lectores deja fuera apuntes y autopublicaciones; al empezar el año hay menos.
  const readers = minYear === maxYear ? 5 : 20;
  const query = [
    `first_publish_year:[${minYear} TO ${maxYear}]`,
    `readinglog_count:[${readers} TO *]`,
  ];
  const subject = getBookGenres()
    .find((g) => g.id === genre)
    ?.id.replaceAll('_', ' ');
  if (subject) query.push(`subject:"${subject}"`);

  const url = new URL('https://openlibrary.org/search.json');
  url.searchParams.set('q', query.join(' '));
  url.searchParams.set('sort', 'trending');
  url.searchParams.set('fields', 'key,title,author_name,first_publish_year,cover_i,subject');
  url.searchParams.set('limit', '40');
  const response = await providerFetch(url, { next: { revalidate: 3600 } });
  if (!response.ok) throw new Error(`Open Library respondió ${response.status}`);
  const data: { docs?: OpenLibraryWork[] } = await response.json();

  return (data.docs ?? [])
    .filter((book) => book.cover_i && isReadableTitle(book.title))
    .slice(0, 30)
    .map((book) => ({
      id: book.key,
      volumeInfo: {
        title: book.title,
        authors: book.author_name,
        publishedDate: book.first_publish_year?.toString(),
        categories: book.subject?.slice(0, 3),
        imageLinks: { thumbnail: `https://covers.openlibrary.org/b/id/${book.cover_i}-L.jpg` },
      },
    }));
}

function getBookGenres() {
  return [
    { id: 'fiction', name: 'Ficción' },
    { id: 'fantasy', name: 'Fantasía' },
    { id: 'science_fiction', name: 'Ciencia Ficción' },
    { id: 'mystery', name: 'Misterio' },
    { id: 'thriller', name: 'Thriller' },
    { id: 'romance', name: 'Romance' },
    { id: 'horror', name: 'Terror' },
    { id: 'biography', name: 'Biografía' },
    { id: 'history', name: 'Historia' },
    { id: 'young_adult', name: 'Juvenil' },
    { id: 'comics', name: 'Cómics' },
    { id: 'poetry', name: 'Poesía' },
  ];
}
