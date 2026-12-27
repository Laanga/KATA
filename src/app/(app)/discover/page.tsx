'use client';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Choice';
import { Select } from '@/components/ui/Select';

import { useMemo, useState } from 'react';
import { Check, Film, Tv, BookOpen, Gamepad2, Plus, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { useMediaStore } from '@/lib/store';
import { useCatalog } from '@/hooks/useCatalog';
import { DiscoverCard } from '@/components/media/DiscoverCard';
import { TitleDetailsDialog } from '@/components/media/TitleDetailsDialog';
import { CardRowSkeleton } from '@/components/ui/Skeleton';
import { HorizontalScroll } from '@/components/ui/HorizontalScroll';
import { sameMedia } from '@/lib/utils/mediaIdentity';
import { MOVIE_GENRES, TV_GENRES } from '@/lib/media/genres';
import { VALID_STATUSES } from '@/lib/utils/constants';
import type { MediaResult } from '@/lib/media/results';
import type { MediaType } from '@/types/media';
const categories = [
  { type: 'MOVIE', label: 'Películas', icon: Film, endpoint: 'movies', rec: 'movie' },
  { type: 'SERIES', label: 'Series', icon: Tv, endpoint: 'series', rec: 'tv' },
  { type: 'BOOK', label: 'Libros', icon: BookOpen, endpoint: 'books', rec: 'book' },
  { type: 'GAME', label: 'Juegos', icon: Gamepad2, endpoint: 'games', rec: 'game' },
] as const;
export default function DiscoverPage() {
  const [type, setType] = useState<MediaType>('MOVIE');
  const [period, setPeriod] = useState('month');
  const [genre, setGenre] = useState('ALL');
  const [opened, setOpened] = useState<MediaResult | null>(null);
  const items = useMediaStore((s) => s.items);
  const userId = useMediaStore((s) => s.userId);
  const addItem = useMediaStore((s) => s.addItem);
  const config = categories.find((c) => c.type === type)!;
  const upcoming = useCatalog(
    `/api/upcoming/${config.endpoint}?${new URLSearchParams({ period, genre })}`,
    type,
    userId,
  );
  const favoriteGenres = useMemo(() => {
    const typed = items.filter((item) => item.type === type);
    const rated = typed.filter((item) => item.rating !== null && item.rating >= 3.5);
    const counts = new Map<string, number>();
    for (const item of rated.length ? rated : typed)
      for (const g of item.genres || []) counts.set(g, (counts.get(g) || 0) + 1);
    return [...counts]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([g]) => g);
  }, [items, type]);
  const genreValues =
    type === 'MOVIE' || type === 'SERIES'
      ? favoriteGenres
          .map((g) => (type === 'MOVIE' ? MOVIE_GENRES : TV_GENRES)[g])
          .filter(Boolean)
          .join(',')
      : favoriteGenres.join(',');
  const [day] = useState(
    () => Math.floor((Date.now() - Date.UTC(new Date().getUTCFullYear(), 0, 1)) / 86400000) + 1,
  );
  // Preferences form part of the URL/cache key. Local filtering updates immediately
  // after saving an item without sending the library's titles in request URLs.
  const recommendations = useCatalog(
    `/api/recommendations?${new URLSearchParams({ type: config.rec, genres: genreValues, daySeed: String(day) })}`,
    type,
    userId,
  );
  const inLibrary = (result: MediaResult) => items.some((item) => sameMedia(item, result));
  const recommended = recommendations.items.filter((item) => !inLibrary(item));
  const add = async (result: MediaResult) => {
    try {
      await addItem({
        title: result.title,
        type: result.type,
        provider: result.provider,
        externalId: result.externalId,
        coverUrl: result.coverUrl || '',
        releaseYear: result.year,
        author: result.author,
        platform: result.platform,
        genres: result.genres,
        status: VALID_STATUSES[result.type][0],
        rating: null,
      });
      toast.success(`"${result.title}" guardado como pendiente`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo guardar. Inténtalo de nuevo.');
      throw e;
    }
  };
  const periods =
    type === 'BOOK'
      ? [
          { value: 'week', label: 'Este año' },
          { value: 'month', label: 'Últimos 2 años' },
          { value: 'quarter', label: 'Últimos 3 años' },
        ]
      : [
          { value: 'week', label: 'Próximos 7 días' },
          { value: 'month', label: 'Próximos 30 días' },
          { value: 'quarter', label: 'Próximos 90 días' },
        ];
  return (
    <main className="container mx-auto max-w-7xl px-4 sm:px-6 pt-10 md:pt-28 pb-nav-safe min-h-screen">
      <header className="mb-6 sm:mb-8">
        <h1 className="kata-title-page">Descubrir</h1>
        <p className="kata-copy mt-2">Lo que encaja contigo y lo que está por llegar.</p>
      </header>
      <div
        className="flex flex-wrap gap-1 sm:gap-2 mb-8"
        role="group"
        aria-label="Tipo de contenido"
      >
        {categories.map((c) => (
          <Chip
            key={c.type}
            selected={type === c.type}
            onClick={() => {
              setType(c.type);
              setGenre('ALL');
            }}
          >
            <c.icon size={17} aria-hidden="true" className="hidden sm:block" />
            {c.label}
          </Chip>
        ))}
      </div>
      <section className="mb-12">
        <h2 className="kata-title-section flex items-center gap-3 mb-3">
          <Sparkles size={22} className="text-emerald-300" />
          {favoriteGenres.length ? 'Para ti' : 'Para empezar'}
        </h2>
        <p className="text-[var(--text-secondary)] mb-6">
          {favoriteGenres.length
            ? `Porque te gusta: ${favoriteGenres.join(', ')}.`
            : 'Muy bien valorados. Cuando guardes y puntúes títulos, aquí verás otros parecidos.'}
        </p>
        {recommendations.loading ? (
          <CardRowSkeleton label="Buscando recomendaciones" />
        ) : recommendations.error ? (
          <div role="status" className="kata-notice kata-notice--warning">
            <p>{recommendations.error}</p>
            <Button variant="ghost" size="sm" onClick={recommendations.retry}>
              Reintentar
            </Button>
          </div>
        ) : recommended.length === 0 ? (
          <p className="text-[var(--text-secondary)]">Hoy no hay sugerencias de este tipo.</p>
        ) : (
          <HorizontalScroll>
            {recommended.map((item) => (
              <DiscoverCard
                key={`${item.provider}-${item.externalId}`}
                item={item}
                onAdd={() => add(item)}
                onOpen={() => setOpened(item)}
              />
            ))}
          </HorizontalScroll>
        )}
      </section>
      <section className="pb-10">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="kata-title-section">
            {type === 'BOOK' ? 'Lecturas recientes' : 'Próximos lanzamientos'}
          </h2>
          <div className="flex w-full gap-2 sm:w-auto [&>div]:min-w-0 [&>div]:flex-1">
            <Select aria-label="Período" value={period} onChange={setPeriod} options={periods} />
            <Select
              aria-label="Género"
              value={genre}
              onChange={setGenre}
              options={[
                { value: 'ALL', label: 'Todos los géneros' },
                ...upcoming.genres.map((g) => ({ value: String(g.id), label: g.name })),
              ]}
            />
          </div>
        </div>
        {upcoming.loading ? (
          <CardRowSkeleton label="Cargando novedades" />
        ) : upcoming.error ? (
          <div role="status" className="kata-notice kata-notice--warning">
            <p>{upcoming.error}</p>
            <Button variant="ghost" size="sm" onClick={upcoming.retry}>
              Reintentar
            </Button>
          </div>
        ) : upcoming.items.length ? (
          <HorizontalScroll>
            {upcoming.items.map((item) => (
              <DiscoverCard
                key={`${item.provider}-${item.externalId}`}
                item={item}
                onAdd={() => add(item)}
                onOpen={() => setOpened(item)}
                isInLibrary={inLibrary(item)}
              />
            ))}
          </HorizontalScroll>
        ) : (
          <p className="text-[var(--text-secondary)]">
            No hay novedades para estos filtros. Prueba otro período o género.
          </p>
        )}
      </section>
      {opened && (
        <TitleDetailsDialog
          media={{ ...opened, releaseYear: opened.year }}
          onClose={() => setOpened(null)}
          actions={
            inLibrary(opened) ? (
              <p className="flex items-center gap-2 text-sm text-emerald-300">
                <Check size={16} aria-hidden="true" />
                Ya está en tu biblioteca
              </p>
            ) : (
              <SaveAction onSave={() => add(opened)} onSaved={() => setOpened(null)} />
            )
          }
        />
      )}
    </main>
  );
}

/** El aviso flotante queda detrás del diálogo: si falla, se dice aquí. */
function SaveAction({ onSave, onSaved }: { onSave: () => Promise<void>; onSaved: () => void }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const save = async () => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await onSave();
      onSaved();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };
  return (
    <>
      {failed && (
        <p role="alert" className="self-center text-sm text-red-300 sm:mr-auto">
          No se pudo guardar. Inténtalo de nuevo.
        </p>
      )}
      <Button isLoading={busy} onClick={() => void save()}>
        {!busy && <Plus size={16} aria-hidden="true" />}
        Guardar
      </Button>
    </>
  );
}
