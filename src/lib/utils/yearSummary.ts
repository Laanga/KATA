import type { MediaItem, MediaType } from '@/types/media';

/*
 * Qué dice una fecha de fin. La base pone `now()` al guardar algo como completado, así que muchas
 * fechas solo cuentan cuándo se añadió el título. No hay una columna que lo distinga, pero la hora
 * sí lo hace, porque la elige Kata cuando la fecha la pone la persona:
 *
 * - Día elegido: mediodía local exacto (12:00:00.000). A esa hora, cambiar de huso no cambia el día.
 * - Solo se sabe el año: 1 de enero a las 12:00:01.000. El segundo de más es la marca.
 * - Cualquier otra hora: automática. Si además es el día en que se añadió, está por confirmar.
 *
 * Se mira el cuarto de hora, no las 12 en punto, para que siga valiendo al viajar: todos los husos
 * van en múltiplos de 15 minutos y un `now()` casi nunca cae en un cuarto de hora exacto.
 */
const QUARTER = 15 * 60_000;
const YEAR_ONLY_MARK = 1000;

const pad = (value: number, length = 2) => String(value).padStart(length, '0');

/** Día local en el formato de `<input type="date">`. */
export const toDateInput = (date: Date) =>
  `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** ISO del mediodía local de un día `AAAA-MM-DD`: la marca de fecha confirmada. */
export function confirmedDay(day: string) {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date, 12).toISOString();
}

/** ISO para «fue ese año, pero no sé qué día». */
export const yearOnlyDate = (year: number) => new Date(year, 0, 1, 12, 0, 1).toISOString();

export const isYearOnly = (completedAt?: string) =>
  !!completedAt && Date.parse(completedAt) % QUARTER === YEAR_ONLY_MARK;

const isConfirmed = (completedAt: string) =>
  Date.parse(completedAt) % QUARTER === 0 || isYearOnly(completedAt);

type Finished = MediaItem & { completedAt: string };

const isFinished = (item: MediaItem): item is Finished =>
  item.status === 'COMPLETED' && !!item.completedAt && !Number.isNaN(Date.parse(item.completedAt));

const yearOf = (iso: string) => new Date(iso).getFullYear();

/** La fecha es la del día en que se añadió y nadie la ha confirmado. */
export const needsConfirmation = (item: MediaItem) =>
  isFinished(item) &&
  !isConfirmed(item.completedAt) &&
  toDateInput(new Date(item.completedAt)) === toDateInput(new Date(item.createdAt));

export const getUndated = (items: MediaItem[]) =>
  items.filter((item) => item.status === 'COMPLETED' && !isFinished(item));

/** Años con algo terminado, del más reciente al más antiguo. */
export const getSummaryYears = (items: MediaItem[]) =>
  [...new Set(items.filter(isFinished).map((item) => yearOf(item.completedAt)))].sort(
    (a, b) => b - a,
  );

// Los catálogos mezclan inglés y español: se unen para no contar dos veces lo mismo.
const GENRES: Record<string, string> = {
  action: 'Acción',
  'action & adventure': 'Acción y aventura',
  adventure: 'Aventura',
  'biography & autobiography': 'Biografía',
  'comics & graphic novels': 'Cómic',
  comedy: 'Comedia',
  fantasy: 'Fantasía',
  fiction: 'Ficción',
  fighting: 'Lucha',
  "hack and slash/beat 'em up": 'Hack and slash',
  history: 'Historia',
  horror: 'Terror',
  'juvenile fiction': 'Ficción juvenil',
  kids: 'Infantil',
  music: 'Música',
  mystery: 'Misterio',
  platform: 'Plataformas',
  poetry: 'Poesía',
  puzzle: 'Puzles',
  racing: 'Carreras',
  'real time strategy (rts)': 'Estrategia',
  'role-playing (rpg)': 'Rol',
  'sci-fi & fantasy': 'Ciencia ficción y fantasía',
  'science fiction': 'Ciencia ficción',
  shooter: 'Disparos',
  simulator: 'Simulación',
  sport: 'Deportes',
  strategy: 'Estrategia',
  tactical: 'Táctica',
  'turn-based strategy (tbs)': 'Estrategia',
  'visual novel': 'Novela visual',
  'war & politics': 'Bélica y política',
  'young adult fiction': 'Ficción juvenil',
};

function topGenres(items: MediaItem[]) {
  const counts = new Map<string, { name: string; count: number }>();
  for (const item of items) {
    const names = (item.genres ?? []).map((genre) => genre.trim()).filter(Boolean);
    const own = new Map(
      names.map((name) => {
        const label = GENRES[name.toLowerCase()] ?? name[0].toUpperCase() + name.slice(1);
        return [label.toLowerCase(), label];
      }),
    );
    for (const [key, name] of own) {
      const known = counts.get(key);
      if (known) known.count += 1;
      else counts.set(key, { name, count: 1 });
    }
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'es'))
    .slice(0, 3);
}

/** Meses empatados con más títulos. Con uno por mes, o muchos empates, no destaca ninguno. */
function busiestMonth(items: Finished[]) {
  const counts = Array<number>(12).fill(0);
  for (const item of items) counts[new Date(item.completedAt).getMonth()] += 1;
  const count = Math.max(...counts);
  const months = counts.flatMap((value, month) => (value === count ? [month] : []));
  return count >= 2 && months.length <= 2 ? { months, count } : null;
}

const TYPES: MediaType[] = ['MOVIE', 'SERIES', 'BOOK', 'GAME'];

export function getYearSummary(items: MediaItem[], year: number) {
  const finished = items
    .filter(isFinished)
    .filter((item) => yearOf(item.completedAt) === year)
    .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt));
  const unconfirmed = finished.filter(needsConfirmation);
  // Mes, primero y último solo salen de días de los que nos fiamos.
  const exact = finished.filter(
    (item) => !needsConfirmation(item) && !isYearOnly(item.completedAt),
  );
  const rated = finished.filter((item) => item.rating !== null);
  // A igual nota va antes lo que tiene una nota escrita y después lo más reciente.
  const ranked: MediaItem[] = [...finished].sort(
    (a, b) =>
      (b.rating ?? -1) - (a.rating ?? -1) ||
      Number(!!b.review?.trim()) - Number(!!a.review?.trim()) ||
      Date.parse(b.completedAt) - Date.parse(a.completedAt) ||
      a.title.localeCompare(b.title, 'es'),
  );
  return {
    year,
    /** Del último terminado al primero. */
    items: finished as MediaItem[],
    total: finished.length,
    byType: TYPES.map((type) => ({
      type,
      count: finished.filter((item) => item.type === type).length,
    }))
      .filter(({ count }) => count > 0)
      .sort((a, b) => b.count - a.count),
    rated: rated.length,
    average: rated.length
      ? rated.reduce((sum, item) => sum + item.rating!, 0) / rated.length
      : null,
    /** Todos, del mejor valorado al que no tiene nota. */
    ranked,
    best: rated.length ? ranked[0] : null,
    genres: topGenres(finished),
    /** Cuántos tienen un día fiable. */
    exact: exact.length,
    busiest: busiestMonth(exact),
    first: exact.length > 1 ? (exact[exact.length - 1] as MediaItem) : null,
    last: exact.length > 1 ? (exact[0] as MediaItem) : null,
    unconfirmed: unconfirmed as MediaItem[],
  };
}
export type YearSummary = ReturnType<typeof getYearSummary>;

const TYPE_NAMES: Record<MediaType, [string, string]> = {
  BOOK: ['libro', 'libros'],
  GAME: ['juego', 'juegos'],
  MOVIE: ['película', 'películas'],
  SERIES: ['serie', 'series'],
};
export const typeName = (type: MediaType, count: number) => TYPE_NAMES[type][count === 1 ? 0 : 1];

/** «marzo», o «marzo y mayo» si empatan. */
export const monthNames = (months: number[]) =>
  months
    .map((month) => new Date(2000, month, 1).toLocaleDateString('es-ES', { month: 'long' }))
    .join(' y ');
