import { MediaItem, MediaFilters, SortBy, GroupedStatus } from '@/types/media';

/**
 * Get all statuses that belong to a grouped status
 */
function getStatusesForGroupedStatus(groupedStatus: GroupedStatus): string[] {
  switch (groupedStatus) {
    case 'WANT_TO_CONSUME':
      return ['WANT_TO_READ', 'WANT_TO_PLAY', 'WANT_TO_WATCH'];
    case 'IN_PROGRESS':
      return ['READING', 'PLAYING', 'WATCHING'];
    case 'COMPLETED':
      return ['COMPLETED'];
    default:
      return [];
  }
}

/**
 * Filter media items based on filters
 */
export function filterMediaItems(items: MediaItem[], filters: MediaFilters): MediaItem[] {
  let filtered = [...items];

  // Filter by type
  if (filters.type !== 'ALL') {
    filtered = filtered.filter((item) => item.type === filters.type);
  }

  // Filter by status (support both grouped and individual statuses)
  if (filters.status !== 'ALL') {
    const statusFilter = filters.status;

    // Check if it's a grouped status
    if (['WANT_TO_CONSUME', 'IN_PROGRESS', 'COMPLETED'].includes(statusFilter)) {
      const statuses = getStatusesForGroupedStatus(statusFilter as GroupedStatus);
      filtered = filtered.filter((item) => statuses.includes(item.status));
    } else {
      // Individual status filter
      filtered = filtered.filter((item) => item.status === statusFilter);
    }
  }

  // Filter by rating (0-5 scale)
  if (filters.rating !== 'ALL') {
    filtered = filtered.filter((item) => {
      if (item.rating === null) return false;

      switch (filters.rating) {
        case 'HIGH':
          return item.rating >= 4; // 4-5 estrellas
        case 'MID':
          return item.rating >= 2.5 && item.rating < 4; // 2.5-3.5 estrellas
        case 'LOW':
          return item.rating < 2.5; // 0-2 estrellas
        default:
          return true;
      }
    });
  }

  // Filter by genre
  if (filters.genre !== 'ALL') {
    filtered = filtered.filter((item) => {
      if (!item.genres || item.genres.length === 0) return false;
      return item.genres.some((genre) => genre.toLowerCase() === filters.genre.toLowerCase());
    });
  }

  return filtered;
}

/** Sin nota no es un cero: esos títulos van siempre al final. */
const byRating = (compare: (a: number, b: number) => number) => (a: MediaItem, b: MediaItem) =>
  a.rating === null || b.rating === null
    ? Number(a.rating === null) - Number(b.rating === null)
    : compare(a.rating, b.rating);

/**
 * Sort media items
 */
export function sortMediaItems(items: MediaItem[], sortBy: SortBy): MediaItem[] {
  const sorted = [...items];

  switch (sortBy) {
    case 'date_added':
      return sorted.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );

    case 'date_added_asc':
      return sorted.sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      );

    case 'rating_desc':
      return sorted.sort(byRating((a, b) => b - a));

    case 'rating_asc':
      return sorted.sort(byRating((a, b) => a - b));

    case 'title_asc':
      return sorted.sort((a, b) => a.title.localeCompare(b.title, 'es'));

    case 'title_desc':
      return sorted.sort((a, b) => b.title.localeCompare(a.title, 'es'));

    default:
      return sorted;
  }
}

/** «Pokemon» encuentra «Pokémon». */
const searchable = (text = '') =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/**
 * Search media items by query
 */
export function searchMediaItems(items: MediaItem[], query: string): MediaItem[] {
  if (!query || query.length < 2) return items;

  const lowerQuery = searchable(query.trim());

  return items.filter((item) => {
    // Search in title
    if (searchable(item.title).includes(lowerQuery)) return true;

    // Search in author (books)
    if (searchable(item.author).includes(lowerQuery)) return true;

    // Search in platform (games)
    if (searchable(item.platform).includes(lowerQuery)) return true;

    // Search in genres
    if (item.genres?.some((genre) => searchable(genre).includes(lowerQuery))) return true;

    return false;
  });
}
