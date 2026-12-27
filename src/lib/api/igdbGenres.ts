/**
 * Géneros de Kata en IGDB. Acción y terror no son géneros allí, sino temas.
 * Las claves son las del filtro de Descubrir y los nombres que se guardan en la biblioteca,
 * que llegan de IGDB en inglés.
 */
const GENRES: Record<string, string> = {
  action: 'themes = (1)',
  horror: 'themes = (19)',
  adventure: 'genres = (31)',
  rpg: 'genres = (12)',
  shooter: 'genres = (5)',
  strategy: 'genres = (11,15,16)',
  puzzle: 'genres = (9)',
  sports: 'genres = (14)',
  simulation: 'genres = (13)',
  racing: 'genres = (10)',
  platformer: 'genres = (8)',
  fighting: 'genres = (4)',
  indie: 'genres = (32)',
  "hack and slash/beat 'em up": 'genres = (25)',
  tactical: 'genres = (24)',
  'visual novel': 'genres = (34)',
  'card & board game': 'genres = (35)',
  arcade: 'genres = (33)',
  music: 'genres = (7)',
  'point-and-click': 'genres = (2)',
  moba: 'genres = (36)',
};
const ALIASES: Record<string, string> = {
  acción: 'action',
  terror: 'horror',
  aventura: 'adventure',
  'role-playing (rpg)': 'rpg',
  estrategia: 'strategy',
  'real time strategy (rts)': 'strategy',
  'turn-based strategy (tbs)': 'strategy',
  deportes: 'sports',
  sport: 'sports',
  simulación: 'simulation',
  simulator: 'simulation',
  carreras: 'racing',
  plataformas: 'platformer',
  platform: 'platformer',
  lucha: 'fighting',
};

/** Condición de IGDB para uno o varios géneros (basta con que coincida uno), o vacía. */
export function igdbGenreCondition(genres: string[]): string {
  const conditions = genres
    .map((genre) => genre.trim().toLowerCase())
    .map((genre) => GENRES[ALIASES[genre] ?? genre])
    .filter(Boolean);
  return conditions.length ? ` & (${[...new Set(conditions)].join(' | ')})` : '';
}
