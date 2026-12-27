export type MediaProvider = 'tmdb' | 'igdb' | 'rawg' | 'google-books' | 'openlibrary';

// Core Media Types
export type MediaType = 'BOOK' | 'GAME' | 'MOVIE' | 'SERIES';

export type MediaStatus =
  | 'WANT_TO_READ'
  | 'READING'
  | 'COMPLETED'
  | 'DROPPED' // Books
  | 'WANT_TO_PLAY'
  | 'PLAYING' // Games (shares COMPLETED, DROPPED)
  | 'WANT_TO_WATCH'
  | 'WATCHING'; // Movies/Series (shares COMPLETED, DROPPED)

/**
 * Por dónde va: página (libros), episodio de una temporada (series), minuto (películas) u horas
 * jugadas (juegos). `total` va en la misma unidad; en series, son los episodios de esa temporada.
 */
export interface MediaProgress {
  current: number;
  total?: number;
  season?: number;
}

export interface MediaItem {
  id: string;
  title: string;
  type: MediaType;
  coverUrl: string;
  rating: number | null;
  status: MediaStatus;

  provider?: MediaProvider;
  externalId?: string;
  /** Al actualizar, la cadena vacía significa «terminado, pero no sé cuándo». */
  completedAt?: string;
  /** `null` al actualizar borra el progreso guardado. */
  progress?: MediaProgress | null;

  // Optional metadata
  author?: string; // Books
  platform?: string; // Games
  releaseYear?: number; // All
  genres?: string[]; // All
  review?: string; // User review

  // Timestamps
  createdAt: string;
  updatedAt?: string;
}

// Grouped status for filtering (simplified)
export type GroupedStatus = 'WANT_TO_CONSUME' | 'IN_PROGRESS' | 'COMPLETED' | 'ALL';

// Filters
export interface MediaFilters {
  type: MediaType | 'ALL';
  status: GroupedStatus | MediaStatus | 'ALL'; // Support both grouped and individual statuses
  rating: 'ALL' | 'HIGH' | 'MID' | 'LOW'; // HIGH: 4-5, MID: 2.5-3.5, LOW: 0-2
  genre: string | 'ALL';
}

export type SortBy =
  'date_added' | 'date_added_asc' | 'rating_desc' | 'rating_asc' | 'title_asc' | 'title_desc';

// Search
export interface SearchResult {
  externalId: string;
  title: string;
  type: MediaType;
  coverUrl: string;
  releaseYear?: number;
  author?: string;
  platform?: string;
}
