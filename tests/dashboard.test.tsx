import { beforeEach, expect, it, vi } from 'vitest';
import { act, render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { getDashboardSummary, getDailyAdditions, formatRating } from '@/lib/utils/dashboard';
import { useMediaStore } from '@/lib/store';
import ProfilePage from '@/app/(app)/profile/page';
import { HomeView } from '@/components/dashboard/HomeView';
import type { MediaItem } from '@/types/media';
import { useTitleDetails } from '@/hooks/useTitleDetails';
import toast from 'react-hot-toast';
const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/components/AuthProvider', () => ({
  useAuth: () => ({ user: { email: 'qa@example.test', user_metadata: { username: 'QA' } } }),
}));
vi.mock('@/components/media/MediaCover', () => ({ MediaCover: () => null }));
vi.mock('@/components/SettingsModal', () => ({ SettingsModal: () => null }));
vi.mock('@/components/media/EditItemModal', () => ({
  EditItemModal: ({ item }: { item: MediaItem }) => <div role="dialog">{item.title}</div>,
}));
const makeItem = (overrides: Partial<MediaItem> = {}): MediaItem => ({
  id: '1',
  title: 'Libro',
  type: 'BOOK',
  coverUrl: '',
  rating: null,
  status: 'READING',
  createdAt: '2026-01-01T12:00:00Z',
  ...overrides,
});
vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() },
}));
vi.mock('@/hooks/useTitleDetails', () => ({ useTitleDetails: vi.fn() }));
const withSeasons = (seasons?: { number: number; episodes: number }[]) =>
  vi.mocked(useTitleDetails).mockImplementation(
    (media) =>
      ({
        details: media && seasons ? { genres: [], seasons } : null,
        loading: false,
        error: null,
        retry: () => {},
      }) as unknown as ReturnType<typeof useTitleDetails>,
  );
vi.mock('@/components/ui/HorizontalScroll', () => ({
  HorizontalScroll: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/ui/Modal', () => ({
  Modal: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div role="dialog" aria-label={title}>
      {children}
    </div>
  ),
}));
beforeEach(() => {
  localStorage.clear();
  useMediaStore.getState().reset('qa');
  useMediaStore.setState({ isInitialized: true });
  push.mockClear();
  vi.mocked(toast.success).mockClear();
  vi.mocked(toast.error).mockClear();
  withSeasons();
});
it('counts all grouped states, includes zero ratings, and sorts without mutating the library', () => {
  const items = [
    makeItem({ rating: 0 }),
    makeItem({ id: '2', status: 'WANT_TO_WATCH', rating: 4 }),
    makeItem({ id: '3', status: 'COMPLETED' }),
    makeItem({ id: '4', updatedAt: '2026-02-01' }),
    makeItem({ id: '5', status: 'DROPPED' }),
  ];
  const stats = getDashboardSummary(items);
  expect(stats).toMatchObject({
    total: 5,
    inProgress: 2,
    pending: 1,
    completed: 1,
    dropped: 1,
    rated: 2,
    average: 2,
  });
  expect(stats.continuing.map((item) => item.id)).toEqual(['4', '1']);
  expect(items[0].id).toBe('1');
  expect(formatRating(0)).toBe('0/5');
  expect(formatRating(null)).toBe('Sin valorar');
  expect(getDashboardSummary([]).average).toBeNull();
});
it('limits previews to five while retaining full totals', () => {
  const stats = getDashboardSummary(
    Array.from({ length: 40 }, (_, index) => makeItem({ id: String(index) })),
  );
  expect(stats.inProgress).toBe(40);
  expect(stats.continuing).toHaveLength(5);
  expect(stats.recent).toHaveLength(5);
});
it('counts 30 local calendar dates including today, excludes older and future additions', () => {
  const now = new Date(2026, 2, 30, 12);
  const items = [
    makeItem({ createdAt: new Date(2026, 2, 1, 12).toISOString() }),
    makeItem({ createdAt: now.toISOString() }),
    makeItem({ createdAt: new Date(2026, 1, 28, 12).toISOString() }),
    makeItem({ createdAt: new Date(2026, 2, 31, 12).toISOString() }),
  ];
  const days = getDailyAdditions(items, now);
  expect(days).toHaveLength(30);
  expect(days[0].count).toBe(1);
  expect(days[29].count).toBe(1);
  expect(days.reduce((sum, day) => sum + day.count, 0)).toBe(2);
});
it('opens an item for editing and clears stale filters before viewing in-progress titles', () => {
  useMediaStore.setState({
    items: [makeItem()],
    searchQuery: 'unrelated',
    filters: { type: 'GAME', genre: 'Drama', rating: 'HIGH', status: 'COMPLETED' },
  });
  render(<HomeView assistants={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'Editar Libro' }));
  expect(screen.getByRole('dialog')).toHaveTextContent('Libro');
  fireEvent.click(screen.getByRole('button', { name: 'Ver todos' }));
  expect(useMediaStore.getState().filters).toEqual({
    type: 'ALL',
    genre: 'ALL',
    rating: 'ALL',
    status: 'IN_PROGRESS',
  });
  expect(useMediaStore.getState().searchQuery).toBe('');
  expect(push).toHaveBeenCalledWith('/library');
});
it('offers a first title when empty and pending titles when nothing is in progress', () => {
  const view = render(<HomeView assistants={false} />);
  expect(screen.getByRole('link', { name: 'Añadir mi primer título' })).toHaveAttribute(
    'href',
    '/search',
  );
  view.unmount();
  useMediaStore.setState({ items: [makeItem({ status: 'COMPLETED' })] });
  render(<HomeView assistants={false} />);
  expect(screen.getByRole('link', { name: 'Ir a Descubrir' })).toHaveAttribute('href', '/discover');
  fireEvent.click(screen.getByRole('button', { name: /Pendientes/ }));
  expect(useMediaStore.getState().filters.status).toBe('WANT_TO_CONSUME');
});
it('finishes a title in one tap, rates it in another and can undo', async () => {
  const updateItem = vi.fn().mockResolvedValue(undefined);
  useMediaStore.setState({ items: [makeItem()], updateItem });
  render(<HomeView assistants={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'Marcar Libro como terminado' }));
  expect(await screen.findByRole('dialog', { name: 'Terminado' })).toBeInTheDocument();
  expect(updateItem).toHaveBeenLastCalledWith('1', { status: 'COMPLETED' });
  fireEvent.click(screen.getByRole('button', { name: '4 estrellas' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(updateItem).toHaveBeenLastCalledWith('1', { rating: 4 });

  fireEvent.click(screen.getByRole('button', { name: 'Marcar Libro como terminado' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Deshacer' }));
  await waitFor(() => expect(updateItem).toHaveBeenLastCalledWith('1', { status: 'READING' }));
});
it('proposes one pending title at a time and starts it with its own status', async () => {
  const updateItem = vi.fn().mockResolvedValue(undefined);
  useMediaStore.setState({
    items: [
      makeItem({ id: 'a', title: 'Celeste', type: 'GAME', status: 'WANT_TO_PLAY' }),
      makeItem({ id: 'b', title: 'Hades', type: 'GAME', status: 'WANT_TO_PLAY' }),
    ],
    updateItem,
  });
  render(<HomeView assistants={false} />);
  const first = screen.queryByText('Celeste') ? 'Celeste' : 'Hades';
  fireEvent.click(screen.getByRole('button', { name: 'Otro' }));
  expect(screen.queryByText(first)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Empezar' }));
  await waitFor(() =>
    expect(updateItem).toHaveBeenCalledWith(expect.any(String), { status: 'PLAYING' }),
  );
});
it('marks a pending film as seen without starting it, and can undo', async () => {
  const film = { type: 'MOVIE', title: 'Dune' } as const;
  useMediaStore.setState({ items: [makeItem({ ...film, status: 'WANT_TO_WATCH' })] });
  const updateItem = fakeSave();
  const view = render(<HomeView assistants={false} />);
  expect(screen.queryByRole('button', { name: 'Empezar' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Ya la he visto' }));
  expect(await screen.findByRole('dialog', { name: 'Vista' })).toBeInTheDocument();
  expect(updateItem).toHaveBeenLastCalledWith('1', { status: 'COMPLETED' });
  fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
  await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Sigue pendiente'));
  expect(updateItem).toHaveBeenLastCalledWith('1', { status: 'WANT_TO_WATCH' });
  view.unmount();
  // Una que ya estaba «en curso» solo se puede dar por vista.
  useMediaStore.setState({ items: [makeItem({ ...film, status: 'WATCHING' })] });
  render(<HomeView assistants={false} />);
  expect(screen.queryByRole('button', { name: /Por dónde vas/ })).toBeNull();
  expect(screen.getByRole('button', { name: 'Marcar Dune como vista' })).toBeEnabled();
});
it('announces the assistants only when they are public, until dismissed', () => {
  const view = render(<HomeView assistants={false} />);
  expect(screen.queryByText(/Claude o ChatGPT/)).toBeNull();
  view.unmount();
  const shown = render(<HomeView assistants />);
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar aviso' }));
  expect(screen.queryByText(/Claude o ChatGPT/)).toBeNull();
  shown.unmount();
  render(<HomeView assistants />);
  expect(screen.queryByText(/Claude o ChatGPT/)).toBeNull();
});
it('preserves zero-rated reviews and opens their editing form', () => {
  useMediaStore.setState({ items: [makeItem({ rating: 0, review: 'No me gustó' })] });
  render(<ProfilePage />);
  expect(screen.getByText('0/5')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Reseñas' }));
  expect(screen.getByText('0/5')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Editar reseña de Libro' }));
  expect(screen.getByRole('dialog')).toHaveTextContent('Libro');
});

const makeSeries = (overrides: Partial<MediaItem> = {}) =>
  makeItem({
    title: 'Serie',
    type: 'SERIES',
    status: 'WATCHING',
    progress: { current: 5, total: 10, season: 2 },
    ...overrides,
  });
/** Guarda como la base: devuelve el título con la fecha de ahora. */
const fakeSave = () => {
  const updateItem = vi.fn(async (id: string, updates: Partial<MediaItem>) => {
    useMediaStore.setState((state) => ({
      items: state.items.map((item) =>
        item.id === id ? { ...item, ...updates, updatedAt: '2026-12-27T12:00:00Z' } : item,
      ),
    }));
  });
  useMediaStore.setState({ updateItem });
  return updateItem;
};
const plusOne = () => screen.getByRole('button', { name: '+1 episodio de Serie' });

it('adds an episode in one tap without double firing or moving the card, and can undo it', async () => {
  useMediaStore.setState({
    items: [
      makeItem({ id: 'b', updatedAt: '2026-12-01T00:00:00Z' }),
      makeSeries({ updatedAt: '2026-11-01T00:00:00Z' }),
    ],
  });
  const updateItem = fakeSave();
  render(<HomeView assistants={false} />);
  expect(screen.getByText('T2 · Episodio 5 de 10')).toBeInTheDocument();
  const button = plusOne();
  // Dos toques antes de que React repinte.
  act(() => {
    button.click();
    button.click();
  });
  expect(await screen.findByText('T2 · Episodio 6 de 10')).toBeInTheDocument();
  expect(updateItem).toHaveBeenCalledTimes(1);
  const titles = () =>
    screen.getAllByRole('article').map((card) => within(card).getByRole('heading').textContent);
  expect(titles()).toEqual(['Libro', 'Serie']);

  const message = vi.mocked(toast.success).mock.calls[0][0] as () => React.ReactElement;
  render(message());
  fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
  expect(await screen.findByText('T2 · Episodio 5 de 10')).toBeInTheDocument();
  expect(titles()).toEqual(['Libro', 'Serie']);
  // Deshacer otra vez no pisa lo que haya ahora.
  fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
  await waitFor(() => expect(plusOne()).toBeEnabled());
  expect(updateItem).toHaveBeenCalledTimes(2);
});
it('puts the last updated title first on a new visit and newly started ones in front', async () => {
  useMediaStore.setState({
    items: [
      makeItem({ id: 'b', updatedAt: '2026-12-01T00:00:00Z' }),
      makeSeries({ updatedAt: '2026-11-01T00:00:00Z' }),
      makeItem({ id: 'c', title: 'Celeste', type: 'GAME', status: 'WANT_TO_PLAY' }),
    ],
  });
  fakeSave();
  const titles = () =>
    screen.getAllByRole('article').map((card) => within(card).getByRole('heading').textContent);
  const view = render(<HomeView assistants={false} />);
  fireEvent.click(plusOne());
  await screen.findByText('T2 · Episodio 6 de 10');
  fireEvent.click(screen.getByRole('button', { name: 'Empezar' }));
  await waitFor(() => expect(titles()).toEqual(['Celeste', 'Libro', 'Serie']));
  view.unmount();
  useMediaStore.setState((state) => ({
    items: state.items.filter((item) => item.id !== 'c'),
  }));
  render(<HomeView assistants={false} />);
  expect(titles()).toEqual(['Serie', 'Libro']);
});
it('moves to the next season, and at the very end leaves finishing to the person', async () => {
  withSeasons([
    { number: 1, episodes: 8 },
    { number: 2, episodes: 10 },
    { number: 3, episodes: 1 },
  ]);
  useMediaStore.setState({
    items: [makeSeries({ progress: { current: 10, total: 10, season: 2 } })],
  });
  const updateItem = fakeSave();
  render(<HomeView assistants={false} />);
  fireEvent.click(plusOne());
  expect(await screen.findByText('T3 · Episodio 1 de 1')).toBeInTheDocument();
  expect(updateItem).toHaveBeenLastCalledWith('1', {
    progress: { current: 1, total: 1, season: 3 },
  });
  expect(screen.queryByRole('button', { name: '+1 episodio de Serie' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Actualizar progreso de Serie' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Marcar Serie como terminado' })).toBeEnabled();
  expect(updateItem).toHaveBeenCalledTimes(1);
});
it('says so when the episode cannot be saved and keeps the previous one', async () => {
  useMediaStore.setState({
    items: [makeSeries()],
    updateItem: vi.fn().mockRejectedValue(new Error('sin red')),
  });
  render(<HomeView assistants={false} />);
  fireEvent.click(plusOne());
  await waitFor(() => expect(toast.error).toHaveBeenCalled());
  expect(screen.getByText('T2 · Episodio 5 de 10')).toBeInTheDocument();
  expect(plusOne()).toBeEnabled();
});
it('asks where they are, and at the end offers to finish keeping the progress', async () => {
  useMediaStore.setState({ items: [makeItem()] });
  const updateItem = fakeSave();
  render(<HomeView assistants={false} />);
  expect(screen.getByText('Libro · Leyendo')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '¿Por dónde vas? Libro' }));
  fireEvent.change(screen.getByLabelText('Página'), { target: { value: '350' } });
  fireEvent.change(screen.getByLabelText('Total de páginas'), { target: { value: '350' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  expect(await screen.findByRole('dialog', { name: 'Has llegado al final' })).toBeInTheDocument();
  expect(updateItem).toHaveBeenLastCalledWith('1', { progress: { current: 350, total: 350 } });
  expect(updateItem).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Marcar como terminado' }));
  expect(await screen.findByRole('dialog', { name: 'Terminado' })).toBeInTheDocument();
  expect(updateItem).toHaveBeenLastCalledWith('1', { status: 'COMPLETED' });
  expect(useMediaStore.getState().items[0].progress).toEqual({ current: 350, total: 350 });
});
it('keeps the dialog open when saving fails, and saves nothing without changes', async () => {
  const updateItem = vi.fn().mockRejectedValue(new Error('sin red'));
  useMediaStore.setState({ items: [makeItem({ progress: { current: 20 } })], updateItem });
  render(<HomeView assistants={false} />);
  const open = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar progreso de Libro' }));
  open();
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(updateItem).not.toHaveBeenCalled();
  open();
  fireEvent.change(screen.getByLabelText('Página'), { target: { value: '25' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await waitFor(() => expect(toast.error).toHaveBeenCalled());
  expect(screen.getByLabelText('Página')).toHaveValue('25');
});
