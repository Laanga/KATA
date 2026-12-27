'use client';
import { useMemo, useState } from 'react';
import {
  BookOpen,
  Film,
  Gamepad2,
  Grid3x3,
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
  Tv,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Choice';
import { TextInput } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';
import { useMediaStore } from '@/lib/store';
import { cn } from '@/lib/utils/cn';
import type { MediaFilters, MediaType, SortBy } from '@/types/media';

const TYPES: { value: MediaType | 'ALL'; label: string; Icon: typeof Film }[] = [
  { value: 'ALL', label: 'Todos', Icon: LayoutGrid },
  { value: 'MOVIE', label: 'Películas', Icon: Film },
  { value: 'SERIES', label: 'Series', Icon: Tv },
  { value: 'BOOK', label: 'Libros', Icon: BookOpen },
  { value: 'GAME', label: 'Juegos', Icon: Gamepad2 },
];
const STATUSES = [
  { value: 'ALL', label: 'Todos los estados' },
  { value: 'WANT_TO_CONSUME', label: 'Pendientes' },
  { value: 'IN_PROGRESS', label: 'En curso' },
  { value: 'COMPLETED', label: 'Completados' },
  { value: 'DROPPED', label: 'Abandonados' },
];
const RATINGS = [
  { value: 'ALL', label: 'Cualquier nota' },
  { value: 'HIGH', label: 'De 4 a 5' },
  { value: 'MID', label: 'De 2,5 a 3,5' },
  { value: 'LOW', label: 'De 0 a 2' },
];
const SORTS = [
  { value: 'date_added', label: 'Añadidos recientemente' },
  { value: 'date_added_asc', label: 'Más antiguos primero' },
  { value: 'rating_desc', label: 'Mejor puntuados' },
  { value: 'rating_asc', label: 'Peor puntuados' },
  { value: 'title_asc', label: 'Título A-Z' },
  { value: 'title_desc', label: 'Título Z-A' },
];

export type ViewMode = 'grid' | 'list';

export function FilterBar({
  viewMode,
  onViewModeChange,
}: {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
}) {
  const filters = useMediaStore((state) => state.filters);
  const sortBy = useMediaStore((state) => state.sortBy);
  const searchQuery = useMediaStore((state) => state.searchQuery);
  const items = useMediaStore((state) => state.items);
  const setFilters = useMediaStore((state) => state.setFilters);
  const setSortBy = useMediaStore((state) => state.setSortBy);
  const setSearchQuery = useMediaStore((state) => state.setSearchQuery);
  const resetFilters = useMediaStore((state) => state.resetFilters);
  const [expanded, setExpanded] = useState(false);

  const genres = useMemo(
    () =>
      [...new Set(items.flatMap((item) => item.genres || []).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, 'es'),
      ),
    [items],
  );
  // Los que en móvil quedan recogidos tras el botón «Filtros».
  const collapsedCount = [
    filters.status !== 'ALL',
    filters.rating !== 'ALL',
    filters.genre !== 'ALL',
    sortBy !== 'date_added',
  ].filter(Boolean).length;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex w-full items-center gap-2 sm:gap-3 xl:order-2 xl:w-auto xl:flex-1">
        <div className="relative min-w-0 flex-1">
          <Search
            aria-hidden="true"
            size={18}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)]"
          />
          <TextInput
            type="search"
            aria-label="Buscar en tu biblioteca"
            placeholder="Buscar"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ paddingLeft: '2.75rem' }}
          />
        </div>
        <Button
          variant="secondary"
          className="sm:hidden shrink-0"
          aria-expanded={expanded}
          aria-controls="library-filters"
          aria-label={collapsedCount ? `Filtros, ${collapsedCount} activos` : 'Filtros'}
          onClick={() => setExpanded(!expanded)}
        >
          <SlidersHorizontal size={18} aria-hidden="true" />
          {collapsedCount > 0 && <span className="tabular-nums">{collapsedCount}</span>}
        </Button>
        <div
          className="liquid-glass-soft inline-flex shrink-0 items-center gap-1 p-1 rounded-full border border-white/10"
          role="group"
          aria-label="Modo de vista"
        >
          <Chip
            selected={viewMode === 'grid'}
            onClick={() => onViewModeChange('grid')}
            aria-label="Vista de cuadrícula"
          >
            <Grid3x3 size={16} aria-hidden="true" />
          </Chip>
          <Chip
            selected={viewMode === 'list'}
            onClick={() => onViewModeChange('list')}
            aria-label="Vista de lista"
          >
            <List size={16} aria-hidden="true" />
          </Chip>
        </div>
      </div>

      <div className="contents">
        <div
          className="liquid-glass-soft flex w-full xl:order-1 xl:w-auto gap-1 p-1 rounded-full border border-white/10"
          role="group"
          aria-label="Tipo de contenido"
        >
          {TYPES.map(({ value, label, Icon }) => (
            <Chip
              key={value}
              aria-label={label}
              selected={filters.type === value}
              onClick={() => setFilters({ type: value })}
              className="flex-1 px-2 xl:flex-none xl:px-3.5"
            >
              <Icon size={16} aria-hidden="true" />
              <span className="hidden sm:inline">{label}</span>
            </Chip>
          ))}
        </div>

        <div
          id="library-filters"
          className={cn(
            'w-full grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-3 xl:order-3 sm:[&>div]:min-w-0 sm:[&>div]:flex-1',
            expanded ? 'grid' : 'hidden',
          )}
        >
          <Select
            aria-label="Estado"
            value={filters.status}
            onChange={(value) => setFilters({ status: value as MediaFilters['status'] })}
            options={STATUSES}
          />
          <Select
            aria-label="Nota"
            value={filters.rating}
            onChange={(value) => setFilters({ rating: value as MediaFilters['rating'] })}
            options={RATINGS}
          />
          {genres.length > 0 && (
            <Select
              aria-label="Género"
              value={filters.genre}
              onChange={(value) => setFilters({ genre: value })}
              options={[
                { value: 'ALL', label: 'Todos los géneros' },
                ...genres.map((genre) => ({ value: genre, label: genre })),
              ]}
            />
          )}
          <Select
            aria-label="Ordenar biblioteca"
            value={sortBy}
            onChange={(value) => setSortBy(value as SortBy)}
            options={SORTS}
          />
          {(collapsedCount > 0 || filters.type !== 'ALL' || searchQuery) && (
            <Button
              variant="ghost"
              onClick={() => {
                resetFilters();
                setSearchQuery('');
                setSortBy('date_added');
              }}
            >
              <X size={16} aria-hidden="true" />
              Restablecer
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
