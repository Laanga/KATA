import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import SearchPage from '@/app/(app)/search/page';
import DiscoverPage from '@/app/(app)/discover/page';
import { TitleDetailsDialog } from '@/components/media/TitleDetailsDialog';
import { useTitleDetails } from '@/hooks/useTitleDetails';
import { useMediaStore } from '@/lib/store';
import type { DetailsQuery, TitleDetails } from '@/types/details';

const result = {
  externalId: '7',
  provider: 'tmdb' as const,
  type: 'MOVIE' as const,
  title: 'La película',
  year: 2020,
  genres: [],
};
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock('@vercel/analytics', () => ({ track: vi.fn() }));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/components/OnboardingProvider', () => ({
  useOnboarding: () => ({ preferences: null, save: vi.fn() }),
}));
vi.mock('@/hooks/useMediaSearch', () => ({
  useMediaSearch: () => ({
    searchQuery: 'película',
    setSearchQuery: vi.fn(),
    activeFilter: 'ALL',
    setActiveFilter: vi.fn(),
    results: [result],
    isSearching: false,
    errors: [],
    retry: vi.fn(),
  }),
}));
vi.mock('@/hooks/useCatalog', () => ({
  useCatalog: (url: string) => ({
    items: url.includes('recommendations') ? [result] : [],
    genres: [],
    loading: false,
    retry: vi.fn(),
  }),
}));

// La caché del hook dura toda la sesión: cada prueba usa un título distinto.
let serial = 0;
const media = (extra: Partial<DetailsQuery> = {}): DetailsQuery => ({
  type: 'MOVIE',
  title: `Título ${++serial}`,
  ...extra,
});
const details = (extra: Partial<TitleDetails> = {}): TitleDetails => ({
  type: 'MOVIE',
  provider: 'tmdb',
  externalId: '1',
  title: 'Otra edición',
  matchedBy: 'id',
  genres: ['Drama'],
  ...extra,
});
const answer = (value: TitleDetails | null) => Response.json({ details: value });
const stubFetch = (implementation: (url: string, init: RequestInit) => Promise<Response>) => {
  const fetch = vi.fn(implementation);
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

beforeEach(() => {
  // jsdom no implementa los diálogos nativos.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  useMediaStore.setState({ items: [], userId: 'user' });
});
afterEach(() => vi.unstubAllGlobals());

/* ---------- Hook ---------- */

it('asks once per title although the parent sends a new object each time', async () => {
  const fetch = stubFetch(async () => answer(details()));
  const title = media({ provider: 'tmdb', externalId: '5', releaseYear: 2001 });
  const { result: hook, rerender } = renderHook(() => useTitleDetails({ ...title }));
  expect(hook.current.loading).toBe(true);
  await waitFor(() => expect(hook.current.details?.title).toBe('Otra edición'));
  rerender();
  rerender();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(new URL(fetch.mock.calls[0][0], 'https://kata.test').searchParams.get('id')).toBe('5');

  const again = renderHook(() => useTitleDetails(title));
  await waitFor(() => expect(again.result.current.loading).toBe(false));
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('shares a request in progress and cancels it when nobody waits for it', async () => {
  let signal!: AbortSignal;
  const fetch = stubFetch((_, init) => {
    signal = init.signal!;
    return new Promise(() => {});
  });
  const title = media();
  const first = renderHook(() => useTitleDetails(title));
  const second = renderHook(() => useTitleDetails(title));
  expect(fetch).toHaveBeenCalledTimes(1);
  first.unmount();
  expect(signal.aborted).toBe(false);
  second.unmount();
  expect(signal.aborted).toBe(true);
});

it('asks for nothing without a title', () => {
  const fetch = stubFetch(async () => answer(null));
  const { result: hook } = renderHook(() => useTitleDetails(null));
  expect(hook.current).toMatchObject({ details: null, loading: false, error: null });
  expect(fetch).not.toHaveBeenCalled();
});

it('explains the request limit and recovers on retry', async () => {
  const fetch = stubFetch(async () => new Response('{}', { status: 429 }));
  const title = media();
  const { result: hook } = renderHook(() => useTitleDetails(title));
  await waitFor(() => expect(hook.current.error).toMatch(/Espera un minuto/));
  fetch.mockResolvedValueOnce(answer(details()));
  act(() => hook.current.retry());
  expect(hook.current.loading).toBe(true);
  await waitFor(() => expect(hook.current.details).not.toBeNull());
  expect(hook.current.error).toBeNull();
});

/* ---------- Diálogo ---------- */

it('shows what is known at once and then the facts, the synopsis and where to watch', async () => {
  let resolve!: (response: Response) => void;
  stubFetch(() => new Promise((done) => (resolve = done)));
  const title = media({ releaseYear: 2010 });
  render(<TitleDetailsDialog media={title} onClose={() => {}} />);
  expect(screen.getByRole('heading', { name: title.title })).toBeInTheDocument();
  expect(screen.getByRole('status', { name: 'Cargando la ficha' })).toBeInTheDocument();

  await act(async () =>
    resolve(
      answer(
        details({
          matchedBy: 'title',
          releaseYear: 2010,
          runtimeMinutes: 148,
          synopsis: 'word '.repeat(150),
          synopsisLanguage: 'en',
          watch: {
            link: 'https://www.themoviedb.org/movie/1/watch',
            subscription: [{ name: 'Netflix' }],
            rent: [],
            buy: [{ name: 'Rakuten TV' }],
          },
        }),
      ),
    ),
  );
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  expect(screen.getByText('2 h 28 min')).toBeInTheDocument();
  expect(screen.getByText('Netflix')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Compra' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Alquiler' })).not.toBeInTheDocument();
  expect(screen.getByText('Datos de dónde ver: JustWatch')).toBeInTheDocument();
  expect(screen.getByText('Datos de la ficha: TMDB')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Ver enlaces en TMDB/ })).toHaveAttribute(
    'target',
    '_blank',
  );
  expect(screen.getByText(/Puede no ser la edición exacta/)).toHaveTextContent('Otra edición');

  const synopsis = screen.getByText(/word word/);
  expect(synopsis).toHaveAttribute('lang', 'en');
  expect(synopsis).toHaveClass('line-clamp-5');
  fireEvent.click(screen.getByRole('button', { name: 'Leer más' }));
  expect(synopsis).not.toHaveClass('line-clamp-5');
  expect(screen.getByRole('button', { name: 'Leer menos' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
});

it('describes games and series with their own facts', async () => {
  stubFetch(async () =>
    answer(
      details({
        type: 'GAME',
        provider: 'igdb',
        hours: { main: 31, complete: 48 },
        platforms: ['PC', 'PlayStation 5'],
      }),
    ),
  );
  const game = render(<TitleDetailsDialog media={media({ type: 'GAME' })} onClose={() => {}} />);
  expect(await screen.findByText('31 h la historia, 48 h al completo')).toBeInTheDocument();
  expect(screen.getByText('PC, PlayStation 5')).toBeInTheDocument();
  expect(screen.queryByText(/JustWatch/)).not.toBeInTheDocument();
  game.unmount();

  stubFetch(async () =>
    answer(
      details({
        type: 'SERIES',
        episodeMinutes: 50,
        seasons: [
          { number: 1, episodes: 7 },
          { number: 2, episodes: 13 },
        ],
      }),
    ),
  );
  render(<TitleDetailsDialog media={media({ type: 'SERIES' })} onClose={() => {}} />);
  expect(await screen.findByText('2 (20 episodios)')).toBeInTheDocument();
  expect(screen.getByText('No consta en suscripción, alquiler ni compra.')).toBeInTheDocument();
});

it('offers a retry after a failure and says when there is nothing to show', async () => {
  const fetch = stubFetch(async () => new Response('{}', { status: 502 }));
  render(<TitleDetailsDialog media={media()} onClose={() => {}} actions={<p>Acción</p>} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar la ficha');
  expect(screen.getByText('Acción')).toBeInTheDocument();
  fetch.mockResolvedValueOnce(answer(null));
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  expect(await screen.findByText(/No hemos encontrado más información/)).toBeInTheDocument();
});

/* ---------- Buscar y Descubrir ---------- */

it('keeps saving from the search card as short as before', () => {
  stubFetch(async () => answer(null));
  render(<SearchPage />);
  fireEvent.click(screen.getByRole('button', { name: 'Guardar: La película' }));
  expect(screen.getByRole('button', { name: 'Añadir a mi biblioteca' })).toBeInTheDocument();
});

it('opens the sheet from the cover, saves from it and returns to it on cancel', async () => {
  stubFetch(async () => answer(null));
  const addItem = vi.fn(async (item) => item);
  useMediaStore.setState({ addItem });
  render(<SearchPage />);
  const openSheet = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Ver ficha de La película' }));
  openSheet();
  const sheet = () => screen.getByRole('dialog', { name: 'Ficha' });
  fireEvent.click(within(sheet()).getByRole('button', { name: 'Guardar' }));
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
  fireEvent.click(within(sheet()).getByRole('button', { name: 'Guardar' }));
  fireEvent.click(screen.getByRole('button', { name: 'Añadir a mi biblioteca' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(addItem).toHaveBeenCalledWith(
    expect.objectContaining({ externalId: '7', releaseYear: 2020 }),
  );
});

it('says that a title is already saved instead of offering to save it', () => {
  stubFetch(async () => answer(null));
  useMediaStore.setState({
    items: [
      {
        ...result,
        id: 'a',
        coverUrl: '',
        rating: null,
        status: 'WATCHING',
        createdAt: '2026-01-01',
      },
    ],
  });
  render(<SearchPage />);
  fireEvent.click(screen.getByRole('button', { name: /^Ver ficha de La película/ }));
  const sheet = within(screen.getByRole('dialog', { name: 'Ficha' }));
  expect(sheet.getByText('Ya está en tu biblioteca')).toBeInTheDocument();
  expect(sheet.queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument();
  fireEvent.click(sheet.getByRole('button', { name: 'Editar' }));
  expect(screen.getByRole('dialog', { name: 'Editar' })).toBeInTheDocument();
});

it('saves with one tap in Discover, from the card or from the sheet', async () => {
  stubFetch(async () => answer(null));
  const addItem = vi.fn().mockRejectedValueOnce(new Error('Sin conexión')).mockResolvedValue({});
  useMediaStore.setState({ addItem });
  render(<DiscoverPage />);
  fireEvent.click(screen.getByRole('button', { name: 'Ver ficha de La película' }));
  const sheet = within(screen.getByRole('dialog', { name: 'Ficha' }));
  fireEvent.click(sheet.getByRole('button', { name: 'Guardar' }));
  expect(await sheet.findByText('No se pudo guardar. Inténtalo de nuevo.')).toBeInTheDocument();
  fireEvent.click(sheet.getByRole('button', { name: 'Guardar' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

  fireEvent.click(screen.getByRole('button', { name: 'Guardar: La película' }));
  await waitFor(() => expect(addItem).toHaveBeenCalledTimes(3));
});
