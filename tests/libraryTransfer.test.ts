import { describe, expect, it } from 'vitest';
import { createBackup, exportCSV, parseImport, validateBackup } from '@/lib/utils/libraryTransfer';
import { mediaItemToDbUpdate } from '@/types/supabase';
import type { MediaItem } from '@/types/media';
import { sameMedia } from '@/lib/utils/mediaIdentity';
const item: MediaItem = {
  id: 'a',
  type: 'MOVIE',
  title: 'Una "cita", aquí',
  status: 'COMPLETED',
  rating: 0,
  review: 'Primera línea\nSegunda "línea"',
  genres: ['Drama, histórico', 'Acción'],
  coverUrl: 'https://image.tmdb.org/a.jpg',
  provider: 'tmdb',
  externalId: '123',
  createdAt: '2020-01-01T00:00:00Z',
  completedAt: '2020-02-01T00:00:00Z',
};
describe('library transfer', () => {
  it('round trips multiline CSV, quoted fields, zero rating, genres, covers and identity', () => {
    expect(parseImport(exportCSV([item]), 'backup.csv').items[0]).toEqual(item);
  });
  it('accepts previous JSON arrays and preserves zero', () => {
    expect(parseImport(JSON.stringify([item]), 'backup.json').items[0].rating).toBe(0);
  });
  it('round trips collections and their relationships', () => {
    const backup = createBackup(
      [item],
      [
        {
          id: 'c',
          userId: 'u',
          name: 'Colección',
          icon: null,
          color: null,
          description: null,
          createdAt: '2020-01-01',
          updatedAt: null,
        },
      ],
      { c: ['a', 'deleted'] },
    );
    expect(validateBackup(backup).relationships).toEqual([{ itemId: 'a', collectionId: 'c' }]);
  });
  it('rejects invalid states, corrupt relationships and duplicate IDs', () => {
    expect(() => validateBackup([{ ...item, status: 'READING' }])).toThrow('estado');
    expect(() => validateBackup([item, item])).toThrow('ID repetido');
    expect(() =>
      validateBackup({
        items: [item],
        collections: [],
        relationships: [{ itemId: 'a', collectionId: 'foreign' }],
      }),
    ).toThrow('inexistente');
  });
  it('makes an explicit empty review a database deletion', () => {
    expect(mediaItemToDbUpdate({ review: '' })).toEqual({ review: null });
    expect(mediaItemToDbUpdate({ status: 'COMPLETED' })).not.toHaveProperty('review');
  });
  it('distinguishes works by provider and ID, including homonymous works', () => {
    expect(sameMedia(item, { ...item, externalId: '456' })).toBe(false);
    expect(sameMedia(item, { ...item, title: 'Translated title' })).toBe(true);
    expect(sameMedia(item, { ...item, type: 'BOOK' })).toBe(false);
  });
});

it('round trips formula-like text without spreadsheet execution or lost apostrophes', () => {
  for (const title of ['=SUM(1,2)', '+Title', '-Title', '@Name', "'Original"]) {
    expect(parseImport(exportCSV([{ ...item, title }]), 'copy.csv').items[0].title).toBe(title);
  }
});

it('round trips progress in JSON and CSV and still accepts files without it', () => {
  const items: MediaItem[] = [
    { ...item, id: 's', type: 'SERIES', progress: { current: 5, total: 10, season: 2 } },
    { ...item, id: 'g', type: 'GAME', progress: { current: 12.5 } },
    { ...item, id: 'n' },
  ];
  const expected = [{ current: 5, total: 10, season: 2 }, { current: 12.5 }, undefined];
  const progress = (content: string, name: string) =>
    parseImport(content, name).items.map((i) => i.progress);
  expect(progress(exportCSV(items), 'copia.csv')).toEqual(expected);
  expect(progress(JSON.stringify(createBackup(items, [], {})), 'copia.json')).toEqual(expected);
  expect(progress('Título,Tipo,Estado\nDune,BOOK,READING', 'antigua.csv')).toEqual([undefined]);
});
it('imports the title without progress when that field is not valid', () => {
  for (const progress of [null, 'x', [], {}, { current: '5' }, { current: -1 }])
    expect(validateBackup([{ ...item, progress }]).items[0].progress).toBeUndefined();
  expect(
    validateBackup([{ ...item, progress: { current: 5, total: 0 } }]).items[0].progress,
  ).toEqual({ current: 5 });
  const csv = 'Título,Tipo,Estado,Progreso\nDune,BOOK,READING,por la mitad';
  expect(parseImport(csv, 'editada.csv').items[0]).toMatchObject({ title: 'Dune' });
});
