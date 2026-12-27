'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, BookOpen, Check, Play, Plus, Shuffle } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '@/components/AuthProvider';
import { useMediaStore } from '@/lib/store';
import { getDashboardSummary, isInProgress, isPending } from '@/lib/utils/dashboard';
import { STATUS_LABELS, TYPE_LABELS } from '@/lib/utils/constants';
import { Button, ButtonLink, MediaButton } from '@/components/ui/Button';
import { HorizontalScroll } from '@/components/ui/HorizontalScroll';
import { Panel } from '@/components/ui/Panel';
import { DashboardSkeleton } from '@/components/ui/Skeleton';
import { AssistantNotice } from '@/components/dashboard/AssistantNotice';
import { FinishDialog } from '@/components/dashboard/FinishDialog';
import { MediaCover } from '@/components/media/MediaCover';
import { EditItemModal } from '@/components/media/EditItemModal';
import type { GroupedStatus, MediaItem, MediaStatus, MediaType } from '@/types/media';

const STARTED: Record<MediaType, MediaStatus> = {
  BOOK: 'READING',
  GAME: 'PLAYING',
  MOVIE: 'WATCHING',
  SERIES: 'WATCHING',
};

export function HomeView({ assistants }: { assistants: boolean }) {
  const { user } = useAuth();
  const router = useRouter();
  const items = useMediaStore((s) => s.items);
  const ready = useMediaStore((s) => s.isInitialized);
  const updateItem = useMediaStore((s) => s.updateItem);
  const [editing, setEditing] = useState<MediaItem | null>(null);
  // Guarda el título como estaba, para poder deshacer.
  const [finished, setFinished] = useState<MediaItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  // Cambia cada día y con «Otro»: propone un pendiente en vez de la lista entera.
  const [turn, setTurn] = useState(() => Math.floor(Date.now() / 86_400_000));
  const summary = getDashboardSummary(items);
  // Lo que está en curso ya se ve arriba.
  const recent = getDashboardSummary(items.filter((item) => !isInProgress(item))).recent;
  const pending = items.filter(isPending);
  const next = pending.length ? pending[turn % pending.length] : null;

  function openLibrary(status: GroupedStatus) {
    const store = useMediaStore.getState();
    store.resetFilters();
    store.setSearchQuery('');
    store.setFilters({ status });
    router.push('/library');
  }
  async function change(item: MediaItem, status: MediaStatus) {
    if (busyId) return false;
    setBusyId(item.id);
    try {
      await updateItem(item.id, { status });
      return true;
    } catch {
      toast.error('No se pudo guardar. Inténtalo de nuevo.');
      return false;
    } finally {
      setBusyId(null);
    }
  }

  if (!ready) return <DashboardSkeleton />;
  return (
    <div className="min-h-screen pb-nav-safe">
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 md:pt-24 pb-10 space-y-8">
        <header className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h1 className="kata-title-page min-w-0 break-words">
              Hola, {user?.user_metadata?.username || 'Usuario'}
            </h1>
            <ButtonLink href="/search" className="shrink-0 self-start sm:self-center">
              <Plus size={18} aria-hidden="true" />
              Añadir título
            </ButtonLink>
          </div>
          {summary.total > 0 && (
            <div role="group" aria-label="Tu biblioteca" className="grid grid-cols-3 gap-2 sm:flex">
              {(
                [
                  ['IN_PROGRESS', summary.inProgress, 'En curso'],
                  ['WANT_TO_CONSUME', summary.pending, 'Pendientes'],
                  ['COMPLETED', summary.completed, 'Completados'],
                ] as const
              ).map(([status, count, label]) => (
                <Button
                  key={status}
                  variant="outline"
                  className="flex-col gap-0 px-2 sm:flex-row sm:gap-2 sm:px-4"
                  onClick={() => openLibrary(status)}
                >
                  <span className="text-lg tabular-nums sm:text-base">{count}</span>
                  <span className="text-xs font-normal text-[var(--text-secondary)] sm:text-sm">
                    {label}
                  </span>
                </Button>
              ))}
            </div>
          )}
        </header>

        {summary.total === 0 ? (
          <Panel tone="accent" className="p-6 sm:p-10">
            <BookOpen size={28} className="text-[var(--accent-primary)] mb-5" aria-hidden="true" />
            <h2 className="kata-title-section">Tu próximo título empieza aquí</h2>
            <p className="kata-copy mt-3 mb-6 max-w-lg">
              Añade un libro, juego, película o serie. Aquí podrás retomar lo que tengas en curso y
              actualizarlo a tu ritmo.
            </p>
            <ButtonLink href="/search">Añadir mi primer título</ButtonLink>
          </Panel>
        ) : (
          <section aria-labelledby="home-continue">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 id="home-continue" className="kata-title-section">
                Sigue con lo tuyo
              </h2>
              {summary.inProgress > 0 && (
                <Button variant="ghost" size="sm" onClick={() => openLibrary('IN_PROGRESS')}>
                  Ver todos
                  <ArrowUpRight size={16} aria-hidden="true" />
                </Button>
              )}
            </div>
            {summary.continuing.length ? (
              <HorizontalScroll>
                {summary.continuing.map((item) => (
                  <article key={item.id} className="w-36 shrink-0 sm:w-48">
                    <MediaButton
                      aria-label={`Actualizar ${item.title}`}
                      onClick={() => setEditing(item)}
                      className="aspect-[2/3]"
                    >
                      <MediaCover
                        src={item.coverUrl}
                        alt=""
                        fill
                        sizes="192px"
                        className="object-cover"
                      />
                    </MediaButton>
                    <h3 className="mt-3 truncate text-sm font-semibold">{item.title}</h3>
                    <p className="mt-0.5 mb-3 text-xs text-[var(--text-secondary)]">
                      {TYPE_LABELS[item.type]} · {STATUS_LABELS[item.status]}
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      aria-label={`Marcar ${item.title} como terminado`}
                      isLoading={busyId === item.id}
                      onClick={async () => {
                        if (await change(item, 'COMPLETED')) setFinished(item);
                      }}
                    >
                      <Check size={16} aria-hidden="true" />
                      Terminado
                    </Button>
                  </article>
                ))}
              </HorizontalScroll>
            ) : (
              <Panel tone="subtle">
                <p className="kata-copy">
                  {next
                    ? 'No tienes nada en curso. Empieza por la propuesta de abajo o elige entre tus pendientes.'
                    : 'No tienes nada en curso ni pendiente. Busca algo nuevo cuando te apetezca.'}
                </p>
              </Panel>
            )}
          </section>
        )}

        {assistants && <AssistantNotice />}

        {summary.total > 0 && (
          <div className="grid gap-8 lg:grid-cols-2 lg:gap-6 items-start">
            <section aria-labelledby="home-next">
              <h2 id="home-next" className="kata-title-section mb-4">
                ¿Y ahora qué?
              </h2>
              {next ? (
                <Panel className="flex gap-4 p-4 sm:p-5">
                  <MediaCover
                    src={next.coverUrl}
                    alt=""
                    width={96}
                    height={144}
                    className="h-36 w-24 shrink-0 rounded-xl object-cover"
                  />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <p className="text-xs text-[var(--text-secondary)]">
                      {TYPE_LABELS[next.type]} de tus pendientes
                    </p>
                    <h3 className="kata-title-dialog mt-1 line-clamp-2">{next.title}</h3>
                    <div className="mt-auto flex flex-wrap gap-2 pt-3">
                      <Button
                        size="sm"
                        isLoading={busyId === next.id}
                        onClick={async () => {
                          if (await change(next, STARTED[next.type]))
                            toast.success(`"${next.title}" ya está en curso`);
                        }}
                      >
                        <Play size={16} aria-hidden="true" />
                        Empezar
                      </Button>
                      {pending.length > 1 && (
                        <Button variant="ghost" size="sm" onClick={() => setTurn(turn + 1)}>
                          <Shuffle size={16} aria-hidden="true" />
                          Otro
                        </Button>
                      )}
                    </div>
                  </div>
                </Panel>
              ) : (
                <Panel tone="subtle">
                  <p className="kata-copy mb-4">
                    No te queda nada pendiente. En Descubrir hay sugerencias según tus gustos.
                  </p>
                  <ButtonLink href="/discover" variant="secondary">
                    Ir a Descubrir
                  </ButtonLink>
                </Panel>
              )}
            </section>
            {recent.length > 0 && (
              <section aria-labelledby="home-recent">
                <h2 id="home-recent" className="kata-title-section mb-4">
                  Últimos añadidos
                </h2>
                <div className="grid grid-cols-5 gap-2 sm:gap-3">
                  {recent.map((item) => (
                    <MediaButton
                      key={item.id}
                      aria-label={`Editar ${item.title}`}
                      title={item.title}
                      onClick={() => setEditing(item)}
                      className="aspect-[2/3] rounded-xl"
                    >
                      <MediaCover
                        src={item.coverUrl}
                        alt=""
                        fill
                        sizes="110px"
                        className="object-cover"
                      />
                    </MediaButton>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>
      {editing && (
        <EditItemModal key={editing.id} item={editing} isOpen onClose={() => setEditing(null)} />
      )}
      {finished && (
        <FinishDialog
          item={finished}
          onClose={() => setFinished(null)}
          onWriteReview={() => {
            setFinished(null);
            setEditing(items.find((item) => item.id === finished.id) ?? finished);
          }}
        />
      )}
    </div>
  );
}
