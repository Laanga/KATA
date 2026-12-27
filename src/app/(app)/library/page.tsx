'use client';
import { Button } from '@/components/ui/Button';

import { useState } from 'react';
import { KataCard } from '@/components/media/KataCard';
import { MediaCover } from '@/components/media/MediaCover';
import { FilterBar, type ViewMode } from '@/components/library/FilterBar';
import { EditItemModal } from '@/components/media/EditItemModal';
import { useIncrementalList } from '@/hooks/useIncrementalList';
import { useMediaStore, useFilteredItems } from '@/lib/store';
import { EmptyState } from '@/components/ui/EmptyState';
import { LibrarySkeleton } from '@/components/ui/Skeleton';
import { BookOpen, Star, Edit } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { formatScore } from '@/lib/utils/dashboard';
import { AnimatedGrid } from '@/components/AnimatedGrid';
import { FadeIn } from '@/components/FadeIn';
import { DashboardMetrics } from '@/components/dashboard/DashboardMetrics';
import CollectionsSidebar from '@/components/collections/CollectionsSidebar';
import CollectionsFilter from '@/components/collections/CollectionsFilter';
import {
  TYPE_COLORS,
  TYPE_LABELS,
  STATUS_LABELS,
  STATUS_COLORS,
  typeColor,
} from '@/lib/utils/constants';
import type { MediaItem } from '@/types/media';

export default function LibraryPage() {
  const router = useRouter();
  const totalItems = useMediaStore((state) => state.items.length);
  const collectionItemIds = useMediaStore((state) => state.collectionItemIds);
  const filteredItems = useFilteredItems();
  const isInitialized = useMediaStore((state) => state.isInitialized);
  const [editingItem, setEditingItem] = useState<MediaItem | null>(null);
  const [selectedCollection, setSelectedCollection] = useState<string | 'ALL'>('ALL');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Set de ids para filtrar por colección en O(n) en lugar de recorrer la colección por cada item.
  const collectionIds =
    selectedCollection === 'ALL' ? null : new Set(collectionItemIds[selectedCollection] || []);
  const displayItems = collectionIds
    ? filteredItems.filter((item) => collectionIds.has(item.id))
    : filteredItems;

  const filters = useMediaStore((state) => state.filters);
  const searchQuery = useMediaStore((state) => state.searchQuery);
  const isFiltered = !!searchQuery || Object.values(filters).some((value) => value !== 'ALL');
  const sortBy = useMediaStore((state) => state.sortBy);
  const { visible, hasMore, sentinelRef } = useIncrementalList(
    displayItems,
    JSON.stringify([filters, searchQuery, sortBy, selectedCollection, viewMode]),
  );
  const clearFilters = () => {
    const store = useMediaStore.getState();
    store.resetFilters();
    store.setSearchQuery('');
  };

  if (!isInitialized) {
    return <LibrarySkeleton />;
  }

  return (
    <>
      <div className="min-h-screen pb-nav-safe relative">
        {/* Ambient glow */}
        <div className="fixed inset-0 pointer-events-none">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl" />
          <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl" />
        </div>

        <CollectionsFilter
          selectedCollection={selectedCollection}
          onCollectionSelect={setSelectedCollection}
        />

        <div className="flex pt-2 md:pt-16 relative z-10">
          {/* Sidebar de Colecciones */}
          <aside
            className="hidden lg:block sticky top-16 h-fit max-h-[calc(100vh-4rem)] shrink-0 overflow-y-auto pt-8 pb-4 pl-4"
            data-lenis-prevent
          >
            <CollectionsSidebar
              selectedCollection={selectedCollection}
              onCollectionSelect={setSelectedCollection}
            />
          </aside>

          {/* Contenido principal */}
          <main className="flex-1 container mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
            <div className="mb-5 sm:mb-6 flex items-end justify-between gap-4">
              <div>
                <h1 className="kata-title-page">Tu biblioteca</h1>
                <p className="kata-copy hidden sm:block">Todo lo que has guardado, a mano.</p>
              </div>
              <p className="shrink-0 pb-1 text-sm text-[var(--text-secondary)]" role="status">
                <span className="font-semibold text-white">{displayItems.length}</span>
                {displayItems.length !== totalItems && ` de ${totalItems}`}{' '}
                {totalItems === 1 ? 'título' : 'títulos'}
              </p>
            </div>

            <DashboardMetrics />

            {/* Fija solo en escritorio: en móvil ocuparía demasiada pantalla */}
            <div className="lg:sticky lg:top-20 z-20 mb-6">
              <div className="kata-toolbar">
                <FilterBar viewMode={viewMode} onViewModeChange={setViewMode} />
              </div>
            </div>

            {/* Results */}
            <div>
              {displayItems.length === 0 ? (
                <EmptyState
                  icon={<BookOpen />}
                  title={
                    totalItems === 0
                      ? 'Tu biblioteca está vacía'
                      : isFiltered
                        ? 'Nada con estos filtros'
                        : 'Colección vacía'
                  }
                  description={
                    totalItems === 0
                      ? 'Busca un libro, juego, película o serie y guárdalo aquí.'
                      : isFiltered
                        ? 'Prueba con otra búsqueda o quita los filtros para ver tus títulos.'
                        : 'Abre cualquier título, pulsa Editar y añádelo a esta colección.'
                  }
                  action={
                    totalItems > 0 && isFiltered
                      ? { label: 'Quitar filtros', onClick: clearFilters }
                      : { label: 'Buscar títulos', onClick: () => router.push('/search') }
                  }
                />
              ) : viewMode === 'grid' ? (
                <AnimatedGrid staggerDelay={0.04}>
                  {visible.map((item) => (
                    <KataCard key={item.id} item={item} />
                  ))}
                </AnimatedGrid>
              ) : (
                <div className="space-y-3">
                  {visible.map((item, index) => (
                    <FadeIn key={item.id} delay={Math.min(index * 0.02, 0.4)}>
                      <div className="kata-panel kata-panel--subtle group flex items-center gap-4 p-3 sm:p-4 transition-all hover:scale-[1.005]">
                        <MediaCover
                          src={item.coverUrl}
                          alt={item.title}
                          width={64}
                          height={96}
                          className="h-20 w-14 sm:h-24 sm:w-16 rounded-lg object-cover flex-shrink-0 ring-1 ring-white/10"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span
                              className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full"
                              style={{
                                backgroundColor: typeColor(item.type, 12),
                                color: TYPE_COLORS[item.type],
                                boxShadow: `inset 0 0 0 1px ${typeColor(item.type, 25)}`,
                              }}
                            >
                              {TYPE_LABELS[item.type]}
                            </span>
                            <span
                              className="text-[10px] font-medium px-2 py-0.5 rounded-full"
                              style={{
                                color: STATUS_COLORS[item.status],
                                backgroundColor: 'rgba(255,255,255,0.04)',
                              }}
                            >
                              {STATUS_LABELS[item.status]}
                            </span>
                          </div>
                          <h3 className="kata-title-dialog mb-0.5 truncate">{item.title}</h3>
                          <p className="text-xs sm:text-sm text-[var(--text-tertiary)] truncate">
                            {[item.author, item.platform, item.releaseYear]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        </div>
                        {item.rating !== null && (
                          <div className="flex items-center gap-1 text-[var(--accent-warning)] text-xs sm:text-sm font-medium px-1 sm:px-3">
                            <Star size={14} fill="currentColor" />
                            {formatScore(item.rating)}
                          </div>
                        )}
                        <Button
                          variant="secondary"
                          onClick={() => setEditingItem(item)}

                          aria-label={`Editar ${item.title}`}
                        >
                          <Edit size={14} />
                          <span className="hidden sm:inline">Editar</span>
                        </Button>
                      </div>
                    </FadeIn>
                  ))}
                </div>
              )}
              {hasMore && <div ref={sentinelRef} aria-hidden="true" className="h-px" />}
            </div>
          </main>
        </div>
      </div>

      {editingItem && (
        <EditItemModal
          item={editingItem}
          isOpen={editingItem !== null}
          onClose={() => setEditingItem(null)}
        />
      )}
    </>
  );
}
