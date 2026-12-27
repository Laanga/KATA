import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { getDashboardSummary, getDailyAdditions, formatRating } from '@/lib/utils/dashboard';
import { useMediaStore } from '@/lib/store';
import ProfilePage from '@/app/(app)/profile/page';
import { HomeView } from '@/components/dashboard/HomeView';
import type { MediaItem } from '@/types/media';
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
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));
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
  fireEvent.click(screen.getAllByRole('button', { name: 'Actualizar Libro' })[0]);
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
