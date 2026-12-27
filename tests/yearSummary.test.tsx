import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import YearSummaryPage from '@/app/(app)/profile/resumen/page';
import { ShareSummary } from '@/components/dashboard/ShareSummary';
import { FinishDateField } from '@/components/media/FinishDateField';
import { useMediaStore } from '@/lib/store';
import {
  coverCredit,
  describeSummaryImage,
  getSummaryImageData,
  optimizedCoverUrl,
  wrapText,
} from '@/lib/utils/summaryImage';
import {
  confirmedDay,
  getSummaryYears,
  getUndated,
  getYearSummary,
  isYearOnly,
  needsConfirmation,
  toDateInput,
  yearOnlyDate,
} from '@/lib/utils/yearSummary';
import type { MediaItem } from '@/types/media';

const { drawSummary, loadSummaryAssets } = vi.hoisted(() => ({
  drawSummary: vi.fn(),
  loadSummaryAssets: vi.fn(),
}));
vi.mock('@/lib/utils/summaryImage', async (original) => ({
  ...(await original<typeof import('@/lib/utils/summaryImage')>()),
  drawSummary,
  loadSummaryAssets,
}));
vi.mock('@/components/AuthProvider', () => ({
  useAuth: () => ({ user: { user_metadata: { username: 'nombre-prueba' } } }),
}));
vi.mock('@/components/media/MediaCover', () => ({ MediaCover: () => null }));
vi.mock('@/components/media/KataCard', () => ({
  KataCard: ({ item }: { item: MediaItem }) => <article>{item.title}</article>,
}));
vi.mock('@/components/media/EditItemModal', () => ({
  EditItemModal: ({ item }: { item: MediaItem }) => <div role="dialog">{item.title}</div>,
}));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));

const make = (id: string, overrides: Partial<MediaItem> = {}): MediaItem => ({
  id,
  title: `Título ${id}`,
  type: 'MOVIE',
  coverUrl: '',
  rating: null,
  status: 'COMPLETED',
  createdAt: '2019-01-01T10:20:30.456Z',
  ...overrides,
});
const local = (...parts: [number, number, number, number?, number?, number?, number?]) =>
  new Date(...(parts as [number, number, number])).toISOString();
/** Guardado y terminado a la vez: lo que hace la base al añadir algo como completado. */
const automatic = (id: string, year: number, overrides: Partial<MediaItem> = {}) => {
  const now = new Date(year, 2, 14, 18, 23, 41, 137).toISOString();
  return make(id, { createdAt: now, completedAt: now, ...overrides });
};

beforeEach(() => {
  localStorage.clear();
  useMediaStore.getState().reset('user');
  loadSummaryAssets.mockResolvedValue({ family: 'sans-serif', covers: [] });
  HTMLCanvasElement.prototype.toBlob = function (callback) {
    callback(new Blob(['png'], { type: 'image/png' }));
  };
});

describe('fechas', () => {
  it('reconoce lo automático, lo confirmado y lo que solo tiene año', () => {
    expect(needsConfirmation(automatic('a', 2026))).toBe(true);
    const day = automatic('b', 2026, { completedAt: confirmedDay('2026-03-14') });
    expect(needsConfirmation(day)).toBe(false);
    expect(new Date(day.completedAt!).getHours()).toBe(12);
    expect(isYearOnly(day.completedAt)).toBe(false);
    expect(isYearOnly(yearOnlyDate(2024))).toBe(true);
    expect(new Date(yearOnlyDate(2024)).getFullYear()).toBe(2024);
    // Automática, pero de otro día que el de guardado: se terminó después y vale.
    expect(needsConfirmation(make('c', { completedAt: local(2026, 4, 2, 21, 3, 9, 12) }))).toBe(
      false,
    );
    // Sin terminar no hay nada que confirmar.
    expect(needsConfirmation(automatic('d', 2026, { status: 'WATCHING' }))).toBe(false);
  });

  it('corta el año con la hora local, también la última noche', () => {
    const items = [
      make('fin', { completedAt: local(2025, 11, 31, 23, 59, 59) }),
      make('inicio', { completedAt: local(2026, 0, 1, 0, 0, 1) }),
      make('sin-fecha'),
      make('pendiente', { status: 'WANT_TO_WATCH', completedAt: local(2020, 1, 1) }),
    ];
    expect(getSummaryYears(items)).toEqual([2026, 2025]);
    expect(getYearSummary(items, 2025).items.map((item) => item.id)).toEqual(['fin']);
    expect(getYearSummary(items, 2026).items.map((item) => item.id)).toEqual(['inicio']);
    expect(getUndated(items).map((item) => item.id)).toEqual(['sin-fecha']);
  });
});

describe('getYearSummary', () => {
  it('cuenta formatos, media, mejor valorado y géneros sin duplicar idiomas', () => {
    const summary = getYearSummary(
      [
        make('1', { completedAt: confirmedDay('2026-02-03'), rating: 5, genres: ['Aventura'] }),
        make('2', {
          type: 'GAME',
          completedAt: confirmedDay('2026-02-10'),
          rating: 5,
          review: 'Me encantó',
          genres: ['Adventure', 'aventura', 'Indie'],
        }),
        make('3', { completedAt: confirmedDay('2026-06-01'), rating: 0 }),
        make('4', { completedAt: confirmedDay('2026-07-01') }),
      ],
      2026,
    );
    expect(summary.byType).toEqual([
      { type: 'MOVIE', count: 3 },
      { type: 'GAME', count: 1 },
    ]);
    expect(summary.average).toBeCloseTo(10 / 3);
    expect(summary.rated).toBe(3);
    // Mismo 5: gana el que tiene una nota escrita.
    expect(summary.best?.id).toBe('2');
    expect(summary.ranked.map((item) => item.id)).toEqual(['2', '1', '3', '4']);
    expect(summary.genres).toEqual([
      { name: 'Aventura', count: 2 },
      { name: 'Indie', count: 1 },
    ]);
    expect(summary.busiest).toEqual({ months: [1], count: 2 });
    expect(summary.first?.id).toBe('1');
    expect(summary.last?.id).toBe('4');
  });

  it('no deduce mes, primero ni último de fechas automáticas o de solo el año', () => {
    const summary = getYearSummary(
      [
        automatic('1', 2026),
        automatic('2', 2026),
        make('3', { completedAt: yearOnlyDate(2026) }),
        make('4', { completedAt: yearOnlyDate(2026) }),
      ],
      2026,
    );
    expect(summary).toMatchObject({ total: 4, exact: 0, busiest: null, first: null, last: null });
    expect(summary.unconfirmed).toHaveLength(2);
  });

  it('aguanta un año vacío y uno con 200 títulos', () => {
    expect(getYearSummary([], 2026)).toMatchObject({ total: 0, average: null, best: null });
    const many = Array.from({ length: 200 }, (_, i) =>
      make(String(i), { completedAt: confirmedDay('2026-05-05'), rating: i % 6 }),
    );
    expect(getYearSummary(many, 2026)).toMatchObject({ total: 200, average: 2.48 });
  });
});

describe('imagen', () => {
  const summaryOf = (count: number, overrides: Partial<MediaItem> = {}) =>
    getYearSummary(
      Array.from({ length: count }, (_, i) =>
        make(String(i), { completedAt: confirmedDay('2026-05-05'), rating: 4, ...overrides }),
      ),
      2026,
    );

  it('elige cuántas portadas caben y solo incluye el nombre si se pide', () => {
    expect(getSummaryImageData(summaryOf(3), 'vertical').covers).toHaveLength(3);
    expect(getSummaryImageData(summaryOf(200), 'vertical').covers).toHaveLength(5);
    expect(getSummaryImageData(summaryOf(200), 'horizontal').covers).toHaveLength(9);
    const anonymous = getSummaryImageData(summaryOf(2, { review: 'privado' }), 'vertical');
    expect(JSON.stringify(anonymous)).not.toMatch(/nombre-prueba|privado/);
    expect(
      describeSummaryImage(getSummaryImageData(summaryOf(1), 'vertical', 'nombre-prueba')),
    ).toContain('Tu nombre de usuario: nombre-prueba');
  });

  it('no publica un mes si alguna fecha no es fiable', () => {
    const exact = summaryOf(3);
    const labels = (summary: typeof exact) =>
      getSummaryImageData(summary, 'vertical').facts.map((fact) => fact.label);
    expect(labels(exact)).toContain('Mes con más títulos');
    expect(labels({ ...exact, exact: 2 })).not.toContain('Mes con más títulos');
  });

  it('pide las portadas al mismo origen y acredita solo las que salen', () => {
    expect(optimizedCoverUrl('https://image.tmdb.org/t/p/w500/a.jpg', 216)).toBe(
      '/_next/image?url=https%3A%2F%2Fimage.tmdb.org%2Ft%2Fp%2Fw500%2Fa.jpg&w=256&q=75',
    );
    expect(coverCredit([])).toBe('');
    expect(coverCredit(['https://image.tmdb.org/a.jpg', 'https://image.tmdb.org/b.jpg'])).toBe(
      'Portadas: TMDB',
    );
    expect(
      coverCredit([
        'https://books.google.com/a',
        'https://images.igdb.com/a',
        'https://image.tmdb.org/a',
      ]),
    ).toBe('Portadas: TMDB, IGDB y Google Books');
  });

  it('parte palabras larguísimas y acaba en puntos suspensivos', () => {
    const measure = (text: string) => text.length;
    expect(wrapText(measure, 'uno dos tres', 7, 3)).toEqual(['uno dos', 'tres']);
    const lines = wrapText(measure, 'abcdefghijklmnopqrstuvwxyz', 10, 2);
    expect(lines).toEqual(['abcdefghij', 'klmnopqrs…']);
  });
});

describe('FinishDateField', () => {
  function Field({ initial, onChange }: { initial: string; onChange: (value: string) => void }) {
    const [value, setValue] = useState(initial);
    return (
      <FinishDateField
        type="BOOK"
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange(next);
        }}
      />
    );
  }
  const today = () => toDateInput(new Date());

  it('no avisa al aparecer y guarda el mediodía local del día elegido', () => {
    const onChange = vi.fn();
    render(<Field initial={new Date().toISOString()} onChange={onChange} />);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Hoy' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Hoy' }));
    expect(onChange).toHaveBeenLastCalledWith(confirmedDay(today()));

    fireEvent.click(screen.getByRole('button', { name: 'Ayer' }));
    const now = new Date();
    expect(onChange).toHaveBeenLastCalledWith(
      new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12).toISOString(),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Otra fecha' }));
    expect(onChange).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole('button', { name: /cambiar mes o año/ }));
    fireEvent.click(screen.getByRole('button', { name: /cambiar año/ }));
    fireEvent.click(screen.getByRole('button', { name: '2020' }));
    fireEvent.click(screen.getByRole('button', { name: 'Febrero' }));
    fireEvent.click(screen.getByRole('button', { name: 'sábado, 29 de febrero de 2020' }));
    expect(onChange).toHaveBeenLastCalledWith(new Date(2020, 1, 29, 12).toISOString());
    expect(screen.queryByRole('grid')).toBeNull();
    expect(
      screen.getByRole('button', {
        name: 'Día en que lo terminaste: sábado, 29 de febrero de 2020',
      }),
    ).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: 'No me acuerdo' }));
    expect(onChange).toHaveBeenLastCalledWith('');
    expect(screen.queryByRole('button', { name: /Día en que lo terminaste/ })).toBeNull();
  });

  it('explica cuando solo se sabe el año', () => {
    render(<Field initial={yearOnlyDate(2021)} onChange={vi.fn()} />);
    expect(screen.getByText(/Solo sabemos que fue en 2021/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Día en que lo terminaste' }));
    expect(screen.getByRole('grid', { name: 'enero de 2021' })).toBeInTheDocument();
  });
});

describe('página', () => {
  const year = new Date().getFullYear();
  const setItems = (items: MediaItem[], fails = false) => {
    const updateItem = vi.fn(async (id: string, updates: Partial<MediaItem>) => {
      if (fails) throw new Error('offline');
      useMediaStore.setState((state) => ({
        items: state.items.map((item) =>
          item.id === id
            ? { ...item, ...updates, completedAt: updates.completedAt || undefined }
            : item,
        ),
      }));
    });
    useMediaStore.setState({ items, updateItem, isInitialized: true });
    return updateItem;
  };
  const row = (title: string) =>
    within(screen.getByRole('group', { name: `Cuándo terminaste ${title}` }));
  const press = async (button: HTMLElement) => {
    await act(async () => {
      fireEvent.click(button);
    });
  };

  it('espera a la biblioteca y ofrece reintentar si falla', () => {
    const view = render(<YearSummaryPage />);
    expect(screen.getByRole('status', { name: 'Cargando Perfil' })).toBeInTheDocument();
    view.unmount();
    useMediaStore.setState({ error: 'Sin conexión' });
    render(<YearSummaryPage />);
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('explica un año sin títulos y no ofrece compartir', () => {
    setItems([]);
    render(<YearSummaryPage />);
    expect(screen.getByText(`Nada terminado en ${year}`)).toBeInTheDocument();
    expect(screen.queryByText('Compártelo')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Año' })).toBeNull();
  });

  it('confirma, cambia de año u olvida cada fecha, y la lista se vacía', async () => {
    const same = automatic('1', year, { title: 'Uno' });
    const updateItem = setItems([
      same,
      automatic('2', year, { title: 'Dos' }),
      automatic('3', year, { title: 'Tres' }),
      make('4', { title: 'Cuatro' }),
      make('5', { title: 'Cinco' }),
    ]);
    const view = render(<YearSummaryPage />);
    await screen.findByRole('button', { name: 'Descargar' });

    await press(row('Uno').getByRole('button', { name: 'Fue ese día' }));
    expect(updateItem).toHaveBeenLastCalledWith('1', {
      completedAt: confirmedDay(toDateInput(new Date(same.completedAt!))),
    });
    await press(row('Dos').getByRole('button', { name: 'Este año' }));
    expect(updateItem).toHaveBeenLastCalledWith('2', { completedAt: yearOnlyDate(year) });

    await press(row('Tres').getByRole('button', { name: 'Otro año' }));
    const choice = within(screen.getByRole('group', { name: 'Año en que terminaste Tres' }));
    expect(choice.getByLabelText('Año')).toHaveValue(String(year - 1));
    fireEvent.change(choice.getByLabelText('Año'), { target: { value: String(year - 3) } });
    expect(updateItem).toHaveBeenCalledTimes(2);
    await press(choice.getByRole('button', { name: 'Guardar' }));
    expect(updateItem).toHaveBeenLastCalledWith('3', { completedAt: yearOnlyDate(year - 3) });

    await press(row('Cuatro').getByRole('button', { name: 'Este año' }));
    // Ya no tenía fecha: no hay nada que escribir en la base, pero deja de preguntarse.
    await press(row('Cinco').getByRole('button', { name: 'No me acuerdo' }));
    expect(updateItem).toHaveBeenCalledTimes(4);
    expect(screen.getByText('No queda ninguna fecha por revisar.')).toBeInTheDocument();

    view.unmount();
    render(<YearSummaryPage />);
    expect(screen.queryByRole('group', { name: /Cuándo terminaste/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Volver a ver el que no recordabas/ }));
    expect(row('Cinco').getByRole('button', { name: 'Este año' })).toBeInTheDocument();
    // El año al que se movió uno ya se puede elegir.
    fireEvent.click(screen.getByRole('button', { name: String(year - 3) }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(`Tu ${year - 3}`);
    expect(screen.getByText('Tres', { selector: 'article' })).toBeInTheDocument();
  });

  it('deshace el último cambio con la fecha que había', async () => {
    const item = automatic('1', year, { title: 'Uno' });
    const updateItem = setItems([item]);
    render(<YearSummaryPage />);
    await press(row('Uno').getByRole('button', { name: 'No me acuerdo' }));
    expect(updateItem).toHaveBeenLastCalledWith('1', { completedAt: '' });
    await press(screen.getByRole('button', { name: 'Deshacer' }));
    expect(updateItem).toHaveBeenLastCalledWith('1', { completedAt: item.completedAt });
    expect(row('Uno').getByRole('button', { name: 'Fue ese día' })).toBeInTheDocument();
  });

  it('conserva la fila y avisa si no se puede guardar', async () => {
    setItems([automatic('1', year, { title: 'Uno' })], true);
    render(<YearSummaryPage />);
    await press(row('Uno').getByRole('button', { name: 'Este año' }));
    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo guardar');
    expect(row('Uno').getByRole('button', { name: 'Este año' })).toBeEnabled();
  });
});

describe('ShareSummary', () => {
  const summary = getYearSummary([make('1', { completedAt: confirmedDay('2026-05-05') })], 2026);

  it('no pone el nombre hasta que se activa y ofrece compartir solo si se puede', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, canShare: () => true, share });
    render(<ShareSummary summary={summary} username="nombre-prueba" />);
    const button = await screen.findByRole('button', { name: 'Compartir' });
    expect(drawSummary.mock.lastCall![1].username).toBeUndefined();
    expect(screen.queryByText(/nombre-prueba/)).toBeNull();
    fireEvent.click(button);
    expect(share.mock.calls[0][0].files[0].name).toBe('kata-2026-vertical.png');

    fireEvent.click(screen.getByRole('checkbox', { name: 'Incluir mi nombre de usuario' }));
    await waitFor(() =>
      expect(drawSummary.mock.lastCall![1]).toMatchObject({ username: 'nombre-prueba' }),
    );
    expect(screen.getByText('Tu nombre de usuario: nombre-prueba')).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it('siempre deja descargar y permite reintentar un fallo', async () => {
    loadSummaryAssets.mockRejectedValueOnce(new Error('sin lienzo'));
    render(<ShareSummary summary={summary} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('button', { name: 'Descargar' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Compartir' })).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });
});
