import type { TitleDetails } from '@/types/details';
import type { MediaProgress, MediaType } from '@/types/media';
import { parseProgress } from '@/types/supabase';

export type Seasons = NonNullable<TitleDetails['seasons']>;

const number = (value: number) => value.toLocaleString('es-ES', { maximumFractionDigits: 1 });

/** Una película se ha visto o no: no se apunta por dónde va. */
export const hasProgress = (type: MediaType) => type !== 'MOVIE';

/** «Página 120 de 350», «T2 · Episodio 5 de 10», «12 h jugadas de unas 40». */
export function progressLabel(type: MediaType, { current, total, season }: MediaProgress): string {
  if (type === 'GAME')
    return `${number(current)} h ${current === 1 ? 'jugada' : 'jugadas'}${total ? ` de unas ${number(total)}` : ''}`;
  const unit = type === 'BOOK' ? 'Página' : 'Episodio';
  const where = `${unit} ${number(current)}${total ? ` de ${number(total)}` : ''}`;
  return type === 'SERIES' && season ? `T${season} · ${where}` : where;
}

/** Versión mínima, para ir junto al estado: «pág. 120», «T2 E5», «12 h». */
export function shortProgressLabel(type: MediaType, { current, season }: MediaProgress): string {
  if (type === 'BOOK') return `pág. ${number(current)}`;
  if (type === 'GAME') return `${number(current)} h`;
  return `${season ? `T${season} ` : ''}E${number(current)}`;
}

/** De 0 a 100, o `null` si no se sabe el total. En series, es el avance de la temporada. */
export function progressPercent(progress?: MediaProgress | null): number | null {
  if (!progress?.total) return null;
  return Math.min(100, Math.max(0, (progress.current / progress.total) * 100));
}

/**
 * Deja un progreso guardable, o `null` si no lo hay. Un total menor que lo ya visto o leído está
 * mal (otra edición, por ejemplo) y se descarta; en juegos es una estimación y puede superarse.
 */
export function cleanProgress(
  type: MediaType,
  raw: { current?: number; total?: number; season?: number },
): MediaProgress | null {
  const parsed = parseProgress(raw);
  if (!parsed) return null;
  const round = (value: number) =>
    type === 'GAME' ? Math.round(value * 10) / 10 : Math.floor(value);
  const current = round(parsed.current);
  const total = round(parsed.total ?? 0);
  const season = Math.floor(parsed.season ?? 0);
  return {
    current,
    ...(total && (type === 'GAME' || total >= current) ? { total } : {}),
    ...(type === 'SERIES' && season ? { season } : {}),
  };
}

export const sameProgress = (a?: MediaProgress | null, b?: MediaProgress | null) =>
  a?.current === b?.current && a?.total === b?.total && a?.season === b?.season;

const seasonAfter = (season: number, seasons?: Seasons) =>
  seasons
    ?.filter((s) => s.number > season && s.episodes > 0)
    .sort((a, b) => a.number - b.number)[0];

/**
 * Un episodio más; al acabar la temporada, el primero de la siguiente. Devuelve `null` si no hay
 * un paso evidente: sin progreso, sin más temporadas conocidas o si no es una serie.
 */
export function nextStep(
  type: MediaType,
  progress?: MediaProgress | null,
  seasons?: Seasons,
): MediaProgress | null {
  if (type !== 'SERIES' || !progress) return null;
  const { current, season } = progress;
  // El total que ha puesto la persona manda sobre el del catálogo.
  const total = progress.total ?? seasons?.find((s) => s.number === season)?.episodes;
  if (total && current === total) {
    const next = season ? seasonAfter(season, seasons) : undefined;
    return next ? { current: 1, total: next.episodes, season: next.number } : null;
  }
  return cleanProgress(type, { current: current + 1, total, season });
}

/** Hacen falta las temporadas para saber si hay otra después o cuántos episodios quedan. */
export const needsSeasons = (type: MediaType, progress?: MediaProgress | null) =>
  type === 'SERIES' && !!progress && (!progress.total || progress.current >= progress.total);

/**
 * ¿Ha llegado al final? En juegos nunca se da por hecho: el total es una media. En series, solo
 * si se sabe que no hay más temporadas.
 */
export function isProgressEnd(
  type: MediaType,
  progress?: MediaProgress | null,
  seasons?: Seasons,
): boolean {
  if (type === 'GAME' || !progress) return false;
  const { current, season } = progress;
  if (type !== 'SERIES' || !season) return !!progress.total && current >= progress.total;
  const total = progress.total ?? seasons?.find((s) => s.number === season)?.episodes;
  return !!total && !!seasons?.length && current === total && !seasonAfter(season, seasons);
}

/** Episodios vistos en total, contando enteras las temporadas anteriores. */
export const episodesSeen = ({ current, season }: MediaProgress, seasons: Seasons) =>
  seasons.reduce((sum, s) => sum + (season && s.number < season ? s.episodes : 0), 0) + current;
