import { describe, expect, it } from 'vitest';
import { igdbGenreCondition } from '@/lib/api/igdbGenres';
import { interleaveResults, isReadableTitle, type MediaResult } from '@/lib/media/results';
import { authErrorMessage } from '@/lib/utils/authErrors';
import { formatScore } from '@/lib/utils/dashboard';
import { filterMediaItems, searchMediaItems, sortMediaItems } from '@/lib/utils/filters';
import type { MediaItem } from '@/types/media';

const item = (title: string, extra: Partial<MediaItem> = {}): MediaItem => ({
  id: title,
  title,
  type: 'GAME',
  status: 'PLAYING',
  rating: null,
  coverUrl: '',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  ...extra,
});
const titles = (items: MediaItem[]) => items.map((i) => i.title);

describe('géneros de IGDB', () => {
  it('usa los temas para acción y terror, que no son géneros en IGDB', () => {
    expect(igdbGenreCondition(['action'])).toBe(' & (themes = (1))');
    expect(igdbGenreCondition(['Terror'])).toBe(' & (themes = (19))');
    expect(igdbGenreCondition(['fighting'])).toBe(' & (genres = (4))');
  });
  it('entiende los nombres guardados en la biblioteca y descarta los desconocidos', () => {
    expect(igdbGenreCondition(['Role-playing (RPG)', 'Platform', 'Inventado'])).toBe(
      ' & (genres = (12) | genres = (8))',
    );
    expect(igdbGenreCondition(['', 'Inventado'])).toBe('');
  });
});

describe('biblioteca', () => {
  const items = [
    item('Sin nota'),
    item('Cero', { rating: 0 }),
    item('Pokémon', { rating: 4.5, status: 'DROPPED' }),
  ];
  it('deja los títulos sin nota al final en ambos órdenes', () => {
    expect(titles(sortMediaItems(items, 'rating_asc'))).toEqual(['Cero', 'Pokémon', 'Sin nota']);
    expect(titles(sortMediaItems(items, 'rating_desc'))).toEqual(['Pokémon', 'Cero', 'Sin nota']);
  });
  it('busca sin tener en cuenta las tildes', () => {
    expect(titles(searchMediaItems(items, 'pokemon '))).toEqual(['Pokémon']);
  });
  it('filtra los abandonados', () => {
    const filters = { type: 'ALL', status: 'DROPPED', rating: 'ALL', genre: 'ALL' } as const;
    expect(titles(filterMediaItems(items, filters))).toEqual(['Pokémon']);
  });
  it('escribe la nota con coma', () => {
    expect([formatScore(4), formatScore(4.5)]).toEqual(['4', '4,5']);
  });
});

it('descarta títulos sin ninguna letra latina', () => {
  expect(['仮面ライダー', 'गोलमाल', 'Ran 乱', '1917'].map(isReadableTitle)).toEqual([
    false,
    false,
    true,
    true,
  ]);
});

it('traduce los errores de acceso y no enseña los desconocidos', () => {
  expect(authErrorMessage({ code: 'same_password' }, 'Fallo')).toMatch(/distinta/);
  expect(authErrorMessage(new Error('Database exploded'), 'Fallo')).toBe('Fallo');
});

describe('búsqueda en todos los formatos', () => {
  const result = (type: MediaResult['type'], title: string): MediaResult => ({
    externalId: title,
    provider: 'tmdb',
    type,
    title,
    genres: [],
  });
  it('alterna los formatos y empieza por el que se llama igual', () => {
    const books = [result('BOOK', 'Guía de Pokémon'), result('BOOK', 'Otra guía')];
    const games = [result('GAME', 'Pokémon GO'), result('GAME', 'Pokemon')];
    expect(interleaveResults([books, [], games], ' pokémon ').map((r) => r.title)).toEqual([
      'Pokemon',
      'Guía de Pokémon',
      'Pokémon GO',
      'Otra guía',
    ]);
    expect(interleaveResults([[], []], 'x')).toEqual([]);
  });
});
