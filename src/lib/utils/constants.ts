import { MediaType, MediaStatus } from '@/types/media';

// Status Labels
export const STATUS_LABELS: Record<MediaStatus, string> = {
  // Books
  WANT_TO_READ: 'Quiero leer',
  READING: 'Leyendo',

  // Games
  WANT_TO_PLAY: 'Quiero jugar',
  PLAYING: 'Jugando',

  // Movies/Series
  WANT_TO_WATCH: 'Quiero ver',
  WATCHING: 'Viendo',

  // Shared
  COMPLETED: 'Completado',
  DROPPED: 'Abandonado',
};

/** El estado como se lee en pantalla: una película se ha visto, no se «completa». */
export const statusLabel = (type: MediaType, status: MediaStatus) =>
  type === 'MOVIE' && status === 'COMPLETED' ? 'Vista' : STATUS_LABELS[status];

// Type Colors (from CSS variables)
export const TYPE_COLORS: Record<MediaType, string> = {
  BOOK: 'var(--color-book)',
  GAME: 'var(--color-game)',
  MOVIE: 'var(--color-movie)',
  SERIES: 'var(--color-series)',
};

/** Color de un formato con transparencia: al ser variables CSS no admiten un sufijo hexadecimal. */
export const typeColor = (type: MediaType, percent: number) =>
  `color-mix(in srgb, ${TYPE_COLORS[type]} ${percent}%, transparent)`;

// Status Colors
export const STATUS_COLORS: Record<string, string> = {
  WANT_TO_READ: 'var(--text-secondary)',
  READING: 'var(--accent-warning)',
  WANT_TO_PLAY: 'var(--text-secondary)',
  PLAYING: 'var(--accent-warning)',
  WANT_TO_WATCH: 'var(--text-secondary)',
  WATCHING: 'var(--accent-warning)',
  COMPLETED: 'var(--accent-success)',
  DROPPED: 'var(--text-tertiary)',
};

// Valid statuses per media type
export const VALID_STATUSES: Record<MediaType, MediaStatus[]> = {
  BOOK: ['WANT_TO_READ', 'READING', 'COMPLETED', 'DROPPED'],
  GAME: ['WANT_TO_PLAY', 'PLAYING', 'COMPLETED', 'DROPPED'],
  MOVIE: ['WANT_TO_WATCH', 'WATCHING', 'COMPLETED'],
  SERIES: ['WANT_TO_WATCH', 'WATCHING', 'COMPLETED', 'DROPPED'],
};

/**
 * Estados que se ofrecen. Las películas solo se ven o no: «Viendo» sigue siendo válido para las
 * copias y los títulos antiguos, y se muestra si es el que ya tienen.
 */
export const statusChoices = (type: MediaType, current?: MediaStatus) =>
  VALID_STATUSES[type].filter(
    (status) => type !== 'MOVIE' || status !== 'WATCHING' || status === current,
  );

// Type icons (emoji)
export const TYPE_ICONS: Record<MediaType, string> = {
  BOOK: '',
  GAME: '',
  MOVIE: '',
  SERIES: '',
};

// Type labels
export const TYPE_LABELS: Record<MediaType, string> = {
  BOOK: 'Libro',
  GAME: 'Juego',
  MOVIE: 'Película',
  SERIES: 'Serie',
};
