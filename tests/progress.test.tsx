import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { ProgressField } from '@/components/media/ProgressField';
import { KataCard } from '@/components/media/KataCard';
import { StatusPicker } from '@/components/media/StatusPicker';
import { useTitleDetails, type TitleDetailsState } from '@/hooks/useTitleDetails';
import {
  cleanProgress,
  isProgressEnd,
  needsSeasons,
  nextStep,
  progressLabel,
  progressPercent,
  shortProgressLabel,
} from '@/lib/utils/progress';
import type { TitleDetails } from '@/types/details';
import type { MediaItem, MediaProgress, MediaType } from '@/types/media';

vi.mock('@/hooks/useTitleDetails', () => ({ useTitleDetails: vi.fn() }));
vi.mock('@/hooks/useEpisodeNames', () => ({
  useEpisodeNames: (id: string | undefined, season: number) =>
    id && season === 2 ? ['El Norte no olvida', 'Las tierras de la noche'] : [],
}));
vi.mock('@/components/media/MediaCover', () => ({ MediaCover: () => null }));

const seasons = [
  { number: 1, episodes: 8 },
  { number: 2, episodes: 10 },
  { number: 3, episodes: 6 },
  { number: 4, episodes: 0 },
];

describe('textos y porcentaje', () => {
  it('describes each type with and without total', () => {
    expect(progressLabel('BOOK', { current: 120, total: 350 })).toBe('Página 120 de 350');
    expect(progressLabel('BOOK', { current: 120 })).toBe('Página 120');
    expect(progressLabel('SERIES', { current: 5, total: 10, season: 2 })).toBe(
      'T2 · Episodio 5 de 10',
    );
    expect(progressLabel('SERIES', { current: 5 })).toBe('Episodio 5');
    expect(progressLabel('GAME', { current: 12, total: 40 })).toBe('12 h jugadas de unas 40');
    expect(progressLabel('GAME', { current: 1 })).toBe('1 h jugada');
    expect(progressLabel('GAME', { current: 12.5 })).toBe('12,5 h jugadas');
    expect(shortProgressLabel('SERIES', { current: 5, total: 10, season: 2 })).toBe('T2 E5');
    expect(shortProgressLabel('BOOK', { current: 120, total: 350 })).toBe('pág. 120');
  });
  it('has no percentage without a usable total and never passes 100', () => {
    expect(progressPercent({ current: 5, total: 10 })).toBe(50);
    expect(progressPercent({ current: 5 })).toBeNull();
    expect(progressPercent({ current: 5, total: 0 })).toBeNull();
    expect(progressPercent(null)).toBeNull();
    expect(progressPercent({ current: 50, total: 40 })).toBe(100);
  });
});

describe('validación', () => {
  it('drops totals that cannot be right, but lets games exceed an estimate', () => {
    expect(cleanProgress('BOOK', { current: 400, total: 350 })).toEqual({ current: 400 });
    expect(cleanProgress('BOOK', { current: 10, total: 0 })).toEqual({ current: 10 });
    expect(cleanProgress('GAME', { current: 50, total: 40 })).toEqual({ current: 50, total: 40 });
  });
  it('keeps decimals only for hours and seasons only for series', () => {
    expect(cleanProgress('GAME', { current: 12.46 })).toEqual({ current: 12.5 });
    expect(cleanProgress('BOOK', { current: 12.9, season: 2 })).toEqual({ current: 12 });
    expect(cleanProgress('SERIES', { current: 3, season: 2 })).toEqual({ current: 3, season: 2 });
  });
  it('is nothing without a valid current value', () => {
    for (const current of [undefined, -1, NaN, Infinity])
      expect(cleanProgress('BOOK', { current, total: 350 })).toBeNull();
    expect(cleanProgress('BOOK', { current: 0, total: 350 })).toEqual({ current: 0, total: 350 });
  });
});

describe('siguiente paso y final', () => {
  it('adds an episode and jumps to the next known season', () => {
    const at = (current: number, season: number, total?: number) => ({ current, total, season });
    expect(nextStep('SERIES', at(5, 2, 10))).toEqual({ current: 6, total: 10, season: 2 });
    expect(nextStep('SERIES', at(10, 2, 10), seasons)).toEqual({
      current: 1,
      total: 6,
      season: 3,
    });
    // Sin total guardado se usa el del catálogo.
    expect(nextStep('SERIES', at(7, 1), seasons)).toEqual({ current: 8, total: 8, season: 1 });
    expect(nextStep('SERIES', at(8, 1), seasons)?.season).toBe(2);
    // Numeración corrida: el catálogo no cuadra, así que solo se suma.
    expect(nextStep('SERIES', at(30, 2), seasons)).toEqual({ current: 31, season: 2 });
  });
  it('has no step without progress, without known seasons at the end, or for other types', () => {
    expect(nextStep('SERIES', null, seasons)).toBeNull();
    expect(nextStep('SERIES', { current: 10, total: 10, season: 2 })).toBeNull();
    expect(nextStep('SERIES', { current: 6, total: 6, season: 3 }, seasons)).toBeNull();
    for (const type of ['BOOK', 'GAME', 'MOVIE'] as const)
      expect(nextStep(type, { current: 5, total: 10 })).toBeNull();
  });
  it('knows the end only when it can be sure', () => {
    expect(isProgressEnd('BOOK', { current: 350, total: 350 })).toBe(true);
    expect(isProgressEnd('BOOK', { current: 350 })).toBe(false);
    expect(isProgressEnd('GAME', { current: 50, total: 40 })).toBe(false);
    expect(isProgressEnd('SERIES', { current: 10, total: 10, season: 2 }, seasons)).toBe(false);
    expect(isProgressEnd('SERIES', { current: 6, total: 6, season: 3 }, seasons)).toBe(true);
    expect(isProgressEnd('SERIES', { current: 6, total: 6, season: 3 })).toBe(false);
  });
  it('asks for the seasons only when they matter', () => {
    expect(needsSeasons('SERIES', { current: 5, total: 10, season: 2 })).toBe(false);
    expect(needsSeasons('SERIES', { current: 10, total: 10, season: 2 })).toBe(true);
    expect(needsSeasons('SERIES', { current: 5, season: 2 })).toBe(true);
    expect(needsSeasons('SERIES', null)).toBe(false);
    expect(needsSeasons('BOOK', { current: 5 })).toBe(false);
  });
});

const respond = (details: Partial<TitleDetails> | null, state: Partial<TitleDetailsState> = {}) =>
  vi.mocked(useTitleDetails).mockReturnValue({
    details: details as TitleDetails | null,
    loading: false,
    error: null,
    retry: () => {},
    ...state,
  });
const onChange = vi.fn();
function Field({ type, value = null }: { type: MediaType; value?: MediaProgress | null }) {
  const [progress, setProgress] = useState(value);
  return (
    <ProgressField
      media={{ title: 'Título', type }}
      value={progress}
      onChange={(next) => {
        onChange(next);
        setProgress(next);
      }}
    />
  );
}
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('ProgressField', () => {
  beforeEach(() => {
    onChange.mockClear();
    respond(null);
  });

  it('proposes the catalogue total without changing anything until it is used', () => {
    respond({ pages: 350 });
    render(<Field type="BOOK" />);
    expect(screen.getByLabelText('Total de páginas')).toHaveValue('350');
    expect(onChange).not.toHaveBeenCalled();
    type('Página', '120');
    expect(onChange).toHaveBeenLastCalledWith({ current: 120, total: 350 });
    expect(onChange).toHaveBeenCalledTimes(1);
  });
  it('prefers the saved total, and lets it be changed or removed', () => {
    respond({ pages: 350 });
    render(<Field type="BOOK" value={{ current: 20, total: 400 }} />);
    expect(screen.getByLabelText('Total de páginas')).toHaveValue('400');
    type('Total de páginas', '410');
    expect(onChange).toHaveBeenLastCalledWith({ current: 20, total: 410 });
    type('Total de páginas', '');
    expect(screen.getByLabelText('Total de páginas')).toHaveValue('');
    expect(onChange).toHaveBeenLastCalledWith({ current: 20 });
  });
  it('can be typed while loading or failing, and adopts a total that arrives later', () => {
    respond(null, { loading: true });
    const view = render(<Field type="BOOK" />);
    expect(screen.getByRole('status')).toHaveTextContent('Buscando');
    type('Página', '45');
    expect(onChange).toHaveBeenLastCalledWith({ current: 45 });
    respond(null, { error: 'fallo' });
    view.rerender(<Field type="BOOK" />);
    expect(screen.getByRole('status')).toHaveTextContent('No se ha podido buscar');
    respond({ pages: 120 });
    view.rerender(<Field type="BOOK" />);
    expect(onChange).toHaveBeenLastCalledWith({ current: 45, total: 120 });
    expect(onChange).toHaveBeenCalledTimes(2);
  });
  it('emits null when emptied', () => {
    render(<Field type="BOOK" value={{ current: 20, total: 400 }} />);
    type('Página', '');
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
  it('warns when it goes past the total and saves without it', () => {
    render(<Field type="BOOK" value={{ current: 20, total: 350 }} />);
    type('Página', '400');
    expect(screen.getByRole('status')).toHaveTextContent('Pasa del total');
    expect(onChange).toHaveBeenLastCalledWith({ current: 400 });
    type('Total de páginas', '500');
    expect(onChange).toHaveBeenLastCalledWith({ current: 400, total: 500 });
  });
  it('accepts decimal hours with comma or point and ignores letters', () => {
    respond({ hours: { main: 40.27 } });
    render(<Field type="GAME" />);
    expect(screen.getByLabelText('Total estimado')).toHaveValue('40,3');
    type('Horas jugadas', '12.5h');
    expect(screen.getByLabelText('Horas jugadas')).toHaveValue('12,5');
    expect(onChange).toHaveBeenLastCalledWith({ current: 12.5, total: 40.3 });
  });
  it('asks for season and episode with two selects of real options', () => {
    respond({ seasons, provider: 'tmdb', externalId: '1399' });
    render(<Field type="SERIES" />);
    const options = (label: string) =>
      within(screen.getByLabelText(label))
        .getAllByRole('option')
        .map((option) => option.textContent);
    expect(options('Temporada')).toEqual(['Temporada 1', 'Temporada 2', 'Temporada 3']);
    expect(options('Episodio')).toHaveLength(9);
    expect(screen.getByLabelText('Episodio')).toHaveDisplayValue('Sin empezar');
    expect(onChange).not.toHaveBeenCalled();
    type('Episodio', '8');
    expect(onChange).toHaveBeenLastCalledWith({ current: 8, total: 8, season: 1 });
    // Otra temporada empieza por su primer episodio, y se ve antes de guardar.
    type('Temporada', '2');
    expect(onChange).toHaveBeenLastCalledWith({ current: 1, total: 10, season: 2 });
    expect(options('Episodio')).toHaveLength(10);
    type('Episodio', '2');
    expect(onChange).toHaveBeenLastCalledWith({ current: 2, total: 10, season: 2 });
    expect(screen.getByRole('status')).toHaveTextContent(
      'Has visto hasta «Las tierras de la noche». Llevas 10 de 24.',
    );
  });
  it('opens where the person is, comes back to it and can be cleared', () => {
    respond({ seasons });
    render(<Field type="SERIES" value={{ current: 5, total: 10, season: 2 }} />);
    expect(screen.getByLabelText('Temporada')).toHaveDisplayValue('Temporada 2');
    expect(screen.getByLabelText('Episodio')).toHaveDisplayValue('Episodio 5');
    expect(screen.getByRole('status')).toHaveTextContent('Has visto hasta el episodio 5');
    type('Temporada', '1');
    expect(onChange).toHaveBeenLastCalledWith({ current: 1, total: 8, season: 1 });
    type('Temporada', '2');
    expect(onChange).toHaveBeenLastCalledWith({ current: 5, total: 10, season: 2 });
    type('Temporada', '1');
    type('Episodio', '');
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
  it('treats the catalogue pages as a proposal: another edition can go past them', () => {
    respond({ pages: 350 });
    render(<Field type="BOOK" />);
    type('Página', '400');
    expect(screen.getByRole('status')).toHaveTextContent('Tu edición tiene más');
    expect(onChange).toHaveBeenLastCalledWith({ current: 400 });
  });
  it('can be written by hand, also while the episodes are still loading', () => {
    respond(null, { loading: true });
    const view = render(<Field type="SERIES" />);
    fireEvent.click(screen.getByRole('button', { name: 'Escribirlo a mano' }));
    type('Temporada', '2');
    type('Episodio', '4');
    expect(onChange).toHaveBeenLastCalledWith({ current: 4, season: 2 });
    respond({ seasons });
    view.rerender(<Field type="SERIES" />);
    expect(screen.getByLabelText('Episodio')).toHaveValue('4');
    expect(onChange).toHaveBeenLastCalledWith({ current: 4, total: 10, season: 2 });
  });
  it('stays in numbers without a list or when the saved count does not match it', () => {
    const view = render(<Field type="SERIES" />);
    expect(screen.getByLabelText('Episodio')).toBeInTheDocument();
    view.unmount();
    respond({ seasons });
    render(<Field type="SERIES" value={{ current: 62, season: 1 }} />);
    expect(screen.getByLabelText('Episodio')).toHaveValue('62');
    expect(onChange).not.toHaveBeenCalled();
  });
});

it('shows progress on library cards only while the title is in progress', () => {
  const item: MediaItem = {
    id: '1',
    title: 'Serie',
    type: 'SERIES',
    status: 'WATCHING',
    coverUrl: '',
    rating: null,
    createdAt: '2026-01-01T00:00:00Z',
    progress: { current: 5, total: 10, season: 2 },
  };
  const view = render(<KataCard item={item} />);
  expect(screen.getByText('Viendo · T2 E5')).toBeInTheDocument();
  view.rerender(<KataCard item={{ ...item, status: 'COMPLETED' }} />);
  expect(screen.getByText('Completado')).toBeInTheDocument();
});

it('films are only seen or not, without losing an older «Viendo»', () => {
  const choose = vi.fn();
  const names = () => screen.getAllByRole('button').map((button) => button.textContent);
  const view = render(<StatusPicker type="MOVIE" value="WANT_TO_WATCH" onChange={choose} />);
  expect(names()).toEqual(['Quiero ver', 'Vista']);
  fireEvent.click(screen.getByRole('button', { name: 'Vista' }));
  expect(choose).toHaveBeenCalledWith('COMPLETED');
  view.rerender(<StatusPicker type="MOVIE" value="WATCHING" onChange={choose} />);
  expect(names()).toEqual(['Quiero ver', 'Viendo', 'Vista']);
  view.rerender(<StatusPicker type="SERIES" value="WATCHING" onChange={choose} />);
  expect(names()).toEqual(['Quiero ver', 'Viendo', 'Completado', 'Abandonado']);
});
