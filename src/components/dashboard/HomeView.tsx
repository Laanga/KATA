'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, BookOpen, Check, Play, Plus, Shuffle } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '@/components/AuthProvider';
import { useMediaStore } from '@/lib/store';
import { getDashboardSummary, isInProgress, isPending } from '@/lib/utils/dashboard';
import { statusLabel, TYPE_LABELS } from '@/lib/utils/constants';
import {
  hasProgress,
  isProgressEnd,
  needsSeasons,
  nextStep,
  progressLabel,
  progressPercent,
  sameProgress,
} from '@/lib/utils/progress';
import { useTitleDetails } from '@/hooks/useTitleDetails';
import { Button, ButtonLink, MediaButton } from '@/components/ui/Button';
import { HorizontalScroll } from '@/components/ui/HorizontalScroll';
import { Panel } from '@/components/ui/Panel';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { DashboardSkeleton } from '@/components/ui/Skeleton';
import { AssistantNotice } from '@/components/dashboard/AssistantNotice';
import { FinishDialog } from '@/components/dashboard/FinishDialog';
import { ProgressDialog } from '@/components/dashboard/ProgressDialog';
import { MediaCover } from '@/components/media/MediaCover';
import { EditItemModal } from '@/components/media/EditItemModal';
import type { GroupedStatus, MediaItem, MediaStatus, MediaType } from '@/types/media';

const STARTED: Record<Exclude<MediaType, 'MOVIE'>, MediaStatus> = {
  BOOK: 'READING',
  GAME: 'PLAYING',
  SERIES: 'WATCHING',
};

const SAVE_ERROR = 'No se pudo guardar. Inténtalo de nuevo.';
const lastChange = (item: MediaItem) => Date.parse(item.updatedAt || item.createdAt);

/**
 * Lo último que se ha tocado va primero al entrar, pero después cada título conserva su sitio:
 * si no, apuntar un episodio movería la fila bajo el dedo. Lo que se empieza se añade delante.
 */
function useContinuing(items: MediaItem[]) {
  const [order, setOrder] = useState<string[]>([]);
  const inProgress = items.filter(isInProgress);
  const added = inProgress
    .filter((item) => !order.includes(item.id))
    .sort((a, b) => lastChange(b) - lastChange(a))
    .map((item) => item.id);
  const current = [...added, ...order];
  if (added.length) setOrder(current);
  return inProgress.sort((a, b) => current.indexOf(a.id) - current.indexOf(b.id)).slice(0, 5);
}

function ContinueCard({
  item,
  onEdit,
  onUpdate,
  onFinish,
}: {
  item: MediaItem;
  onEdit: () => void;
  onUpdate: () => void;
  onFinish: () => Promise<unknown>;
}) {
  const updateItem = useMediaStore((s) => s.updateItem);
  const [busy, setBusy] = useState<'step' | 'finish' | null>(null);
  // El estado llega tarde para un doble toque; la referencia, no.
  const locked = useRef(false);
  const { type } = item;
  const isFilm = !hasProgress(type);
  const progress = isFilm ? null : item.progress;
  const { details } = useTitleDetails(needsSeasons(type, progress) ? item : null);
  const step = nextStep(type, progress, details?.seasons);
  const percent = progressPercent(progress);
  const ended = isProgressEnd(type, progress, details?.seasons);

  async function run(action: 'step' | 'finish', task: () => Promise<unknown>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(action);
    try {
      await task();
    } finally {
      locked.current = false;
      setBusy(null);
    }
  }

  async function addEpisode() {
    if (!step) return;
    const id = `progress-${item.id}`;
    const undo = async () => {
      toast.dismiss(id);
      // Si después lo ha cambiado por otro lado, no se pisa.
      const now = useMediaStore.getState().getItemById(item.id);
      if (!now || !sameProgress(now.progress, step)) return;
      try {
        await updateItem(item.id, { progress });
      } catch {
        toast.error(SAVE_ERROR);
      }
    };
    try {
      await updateItem(item.id, { progress: step });
    } catch {
      toast.error(SAVE_ERROR, { id });
      return;
    }
    toast.success(
      () => (
        <span className="flex items-center gap-2">
          <span>
            {item.title}: {progressLabel(type, step)}
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="shrink-0"
            onClick={() => void run('step', undo)}
          >
            Deshacer
          </Button>
        </span>
      ),
      { id, duration: 6000 },
    );
  }

  return (
    <article className="w-36 shrink-0 sm:w-48">
      <MediaButton aria-label={`Editar ${item.title}`} onClick={onEdit} className="aspect-[2/3]">
        <MediaCover src={item.coverUrl} alt="" fill sizes="192px" className="object-cover" />
      </MediaButton>
      <h3 className="mt-3 truncate text-sm font-semibold">{item.title}</h3>
      <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
        {progress
          ? progressLabel(type, progress)
          : `${TYPE_LABELS[type]} · ${statusLabel(type, item.status)}`}
      </p>
      <ProgressBar percent={percent} className="mt-2 mb-3" />
      {isFilm ? null : step ? (
        <Button
          variant="outline"
          size="sm"
          className="w-full px-2"
          aria-label={`+1 episodio de ${item.title}`}
          isLoading={busy === 'step'}
          disabled={!!busy}
          onClick={() => void run('step', addEpisode)}
        >
          +1 episodio
        </Button>
      ) : (
        <Button
          variant={ended ? 'ghost' : 'outline'}
          size="sm"
          className="w-full px-2"
          aria-label={
            progress ? `Actualizar progreso de ${item.title}` : `¿Por dónde vas? ${item.title}`
          }
          disabled={!!busy}
          onClick={onUpdate}
        >
          {progress ? 'Actualizar' : '¿Por dónde vas?'}
        </Button>
      )}
      <Button
        variant={ended || isFilm ? 'outline' : 'ghost'}
        size="sm"
        className={isFilm ? 'w-full px-2' : 'mt-1 w-full px-2'}
        aria-label={`Marcar ${item.title} como ${isFilm ? 'vista' : 'terminado'}`}
        isLoading={busy === 'finish'}
        disabled={!!busy}
        onClick={() => void run('finish', onFinish)}
      >
        <Check size={16} aria-hidden="true" />
        {isFilm ? 'Ya la he visto' : 'Terminado'}
      </Button>
    </article>
  );
}

export function HomeView({ assistants }: { assistants: boolean }) {
  const { user } = useAuth();
  const router = useRouter();
  const items = useMediaStore((s) => s.items);
  const ready = useMediaStore((s) => s.isInitialized);
  const updateItem = useMediaStore((s) => s.updateItem);
  const [editing, setEditing] = useState<MediaItem | null>(null);
  // Guarda el título como estaba, para poder deshacer.
  const [finished, setFinished] = useState<MediaItem | null>(null);
  const [updating, setUpdating] = useState<MediaItem | null>(null);
  const [startingId, setStartingId] = useState<string | null>(null);
  // Cambia cada día y con «Otro»: propone un pendiente en vez de la lista entera.
  const [turn, setTurn] = useState(() => Math.floor(Date.now() / 86_400_000));
  const summary = getDashboardSummary(items);
  const continuing = useContinuing(items);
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
    try {
      await updateItem(item.id, { status });
      return true;
    } catch {
      toast.error(SAVE_ERROR);
      return false;
    }
  }
  async function finish(item: MediaItem) {
    if (!(await change(item, 'COMPLETED'))) return;
    setUpdating(null);
    setFinished(item);
  }
  async function start(item: MediaItem) {
    if (startingId) return;
    const { type } = item;
    setStartingId(item.id);
    // Una película no se queda a medias: de pendiente pasa a vista.
    if (type === 'MOVIE') await finish(item);
    else if (await change(item, STARTED[type])) toast.success(`"${item.title}" ya está en curso`);
    setStartingId(null);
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
            {continuing.length ? (
              <HorizontalScroll>
                {continuing.map((item) => (
                  <ContinueCard
                    key={item.id}
                    item={item}
                    onEdit={() => setEditing(item)}
                    onUpdate={() => setUpdating(item)}
                    onFinish={() => finish(item)}
                  />
                ))}
              </HorizontalScroll>
            ) : (
              <Panel tone="subtle">
                <p className="kata-copy">
                  {next
                    ? 'No tienes nada en curso. Mira la propuesta de abajo o elige entre tus pendientes.'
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
                        isLoading={startingId === next.id}
                        onClick={() => void start(next)}
                      >
                        {next.type === 'MOVIE' ? (
                          <>
                            <Check size={16} aria-hidden="true" />
                            Ya la he visto
                          </>
                        ) : (
                          <>
                            <Play size={16} aria-hidden="true" />
                            Empezar
                          </>
                        )}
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
      {updating && (
        <ProgressDialog
          key={updating.id}
          item={updating}
          onClose={() => setUpdating(null)}
          onFinish={() => finish(updating)}
        />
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
