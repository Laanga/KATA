'use client';
import { useMemo, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { ShareSummary } from '@/components/dashboard/ShareSummary';
import { EditItemModal } from '@/components/media/EditItemModal';
import { KataCard } from '@/components/media/KataCard';
import { MediaCover } from '@/components/media/MediaCover';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Choice';
import { NativeSelect } from '@/components/ui/Field';
import { Panel } from '@/components/ui/Panel';
import { ProfileSkeleton } from '@/components/ui/Skeleton';
import { useIncrementalList } from '@/hooks/useIncrementalList';
import { useMediaStore } from '@/lib/store';
import { formatRating } from '@/lib/utils/dashboard';
import {
  confirmedDay,
  getSummaryYears,
  getUndated,
  getYearSummary,
  monthNames,
  needsConfirmation,
  toDateInput,
  typeName,
  yearOnlyDate,
  type YearSummary,
} from '@/lib/utils/yearSummary';
import type { MediaItem } from '@/types/media';

const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });

export default function YearSummaryPage() {
  const ready = useMediaStore((s) => s.isInitialized);
  const error = useMediaStore((s) => s.error);
  const loading = useMediaStore((s) => s.isLoading);
  const initialize = useMediaStore((s) => s.initialize);
  if (ready) return <SummaryView />;
  // DataBoundary solo cubre las pantallas principales.
  if (error)
    return (
      <main className="min-h-screen grid place-items-center p-6">
        <div className="max-w-md text-center space-y-5" role="alert">
          <h1 className="kata-title-page">No pudimos cargar tu resumen</h1>
          <p>{error}</p>
          <Button isLoading={loading} onClick={() => void initialize().catch(() => {})}>
            Reintentar
          </Button>
        </div>
      </main>
    );
  return (
    <div className="max-w-6xl mx-auto px-4 pt-10 md:pt-24 pb-nav-safe">
      <ProfileSkeleton />
    </div>
  );
}

function SummaryView() {
  const items = useMediaStore((s) => s.items);
  const [currentYear] = useState(() => new Date().getFullYear());
  const [chosen, setChosen] = useState<number | null>(null);
  const available = getSummaryYears(items);
  const year = chosen ?? available[0] ?? currentYear;
  // El elegido sigue a la vista aunque se quede sin títulos al corregir fechas.
  const years = [...new Set([...available, year])].sort((a, b) => b - a);

  return (
    <div className="min-h-screen pb-nav-safe">
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 md:pt-24 pb-10 space-y-6">
        <header>
          <ButtonLink href="/profile" variant="ghost" size="sm" className="-ml-3 mb-3">
            <ArrowLeft size={16} aria-hidden="true" />
            Perfil
          </ButtonLink>
          <h1 className="kata-title-page">Tu {year}</h1>
          {years.length > 1 && (
            <div role="group" aria-label="Año" className="mt-5 flex flex-wrap gap-2">
              {years.map((option) => (
                <Chip key={option} selected={option === year} onClick={() => setChosen(option)}>
                  {option}
                </Chip>
              ))}
            </div>
          )}
        </header>

        <YearContent items={items} year={year} currentYear={currentYear} />
      </main>
    </div>
  );
}

function YearContent({
  items,
  year,
  currentYear,
}: {
  items: MediaItem[];
  year: number;
  currentYear: number;
}) {
  const { user } = useAuth();
  // La imagen se vuelve a dibujar cuando cambia este objeto.
  const summary = useMemo(() => getYearSummary(items, year), [items, year]);
  return (
    <>
      {summary.total > 0 ? (
        <Figures summary={summary} />
      ) : (
        <Panel tone="subtle" className="p-5 sm:p-6">
          <h2 className="kata-title-section">Nada terminado en {year}</h2>
          <p className="kata-copy mt-2 mb-4">
            Aquí aparecerá lo que marques como completado con fecha de {year}.
          </p>
          <ButtonLink href="/library" variant="secondary">
            Ir a mi biblioteca
          </ButtonLink>
        </Panel>
      )}

      <DateReview key={year} items={items} year={year} currentYear={currentYear} />

      {summary.total > 0 && (
        <>
          <ShareSummary summary={summary} username={user?.user_metadata?.username} />
          <TitleGrid summary={summary} />
        </>
      )}
    </>
  );
}

function Figures({ summary }: { summary: YearSummary }) {
  const { total, best, busiest, first, last, exact } = summary;
  const facts: { label: string; value: string; note?: string }[] = [];
  if (summary.average !== null)
    facts.push({
      label: total === 1 ? 'Valoración' : 'Valoración media',
      value: formatRating(summary.average),
      note: summary.rated < total ? `${summary.rated} de ${total} con valoración` : undefined,
    });
  if (best && total > 1)
    facts.push({ label: 'Mejor valorado', value: best.title, note: formatRating(best.rating) });
  if (summary.genres.length)
    facts.push({
      label: summary.genres.length === 1 ? 'Género' : 'Géneros más repetidos',
      value: summary.genres.map((genre) => genre.name).join(', '),
    });
  if (busiest)
    facts.push({
      label: 'Mes con más títulos',
      value: monthNames(busiest.months).replace(/^./, (letter) => letter.toUpperCase()),
      note: `${busiest.count} títulos${busiest.months.length > 1 ? ' en cada uno' : ''}`,
    });
  if (first)
    facts.push({ label: 'El primero', value: first.title, note: longDate(first.completedAt!) });
  if (last)
    facts.push({ label: 'El último', value: last.title, note: longDate(last.completedAt!) });

  return (
    <Panel className="p-5 sm:p-6">
      <h2 className="kata-title-section">
        <span className="text-5xl tabular-nums sm:text-6xl">{total}</span>{' '}
        {total === 1 ? 'título terminado' : 'títulos terminados'}
      </h2>
      <p className="kata-copy mt-3">
        {summary.byType.map(({ type, count }) => `${count} ${typeName(type, count)}`).join(' · ')}
      </p>
      {facts.length > 0 && (
        <dl className="mt-6 grid gap-x-6 gap-y-5 border-t border-[var(--kata-border)] pt-6 sm:grid-cols-2 lg:grid-cols-3">
          {facts.map((fact) => (
            <div key={fact.label} className="min-w-0">
              <dt className="text-sm text-[var(--text-secondary)]">{fact.label}</dt>
              <dd className="mt-1">
                <span className="kata-title-dialog block">{fact.value}</span>
                {fact.note && (
                  <span className="text-sm text-[var(--text-secondary)]">{fact.note}</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {exact < total && total > 1 && (
        <p className="mt-6 text-sm text-[var(--text-secondary)]">
          {exact < 2
            ? 'Cuando sepamos el día de más títulos verás también el primero, el último y el mes con más.'
            : `El primero, el último y el mes con más títulos solo tienen en cuenta los ${exact} con el día confirmado.`}
        </p>
      )}
    </Panel>
  );
}

const UNKNOWN_KEY = 'kata:finish-date-unknown';

function readUnknown(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(UNKNOWN_KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}
function saveUnknown(ids: string[]) {
  try {
    localStorage.setItem(UNKNOWN_KEY, JSON.stringify(ids));
  } catch {
    /* Sin almacenamiento local se volverán a proponer en la próxima visita. */
  }
}

/**
 * Títulos sin fecha, o con la fecha automática del día en que se añadieron. «No me acuerdo» no
 * tiene dónde guardarse en la base (sin fecha es sin fecha), así que se recuerda en el dispositivo.
 */
function DateReview({
  items,
  year,
  currentYear,
}: {
  items: MediaItem[];
  year: number;
  currentYear: number;
}) {
  const updateItem = useMediaStore((s) => s.updateItem);
  const [unknown, setUnknown] = useState(readUnknown);
  const [limit, setLimit] = useState(5);
  const [saving, setSaving] = useState<string[]>([]);
  const [failed, setFailed] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ item: MediaItem; text: string } | null>(null);
  const [editing, setEditing] = useState<MediaItem | null>(null);
  // Quien pone un año anterior suele repetirlo en varios títulos seguidos.
  const [otherYear, setOtherYear] = useState(year === currentYear ? year - 1 : currentYear);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const undated = getUndated(items);
  const discarded = undated.filter((item) => unknown.includes(item.id));
  const pending = [
    ...items.filter(
      (item) => needsConfirmation(item) && new Date(item.completedAt!).getFullYear() === year,
    ),
    ...undated.filter((item) => !unknown.includes(item.id)),
  ];

  const remember = (ids: string[]) => {
    setUnknown(ids);
    saveUnknown(ids);
  };
  const save = async (item: MediaItem, completedAt: string, text: string) => {
    if (saving.includes(item.id)) return;
    setSaving((ids) => [...ids, item.id]);
    setFailed(null);
    try {
      // Si ya estaba sin fecha no hay nada que cambiar en la base.
      if (completedAt !== (item.completedAt ?? '')) await updateItem(item.id, { completedAt });
      const others = readUnknown().filter((id) => id !== item.id);
      remember(completedAt ? others : [...others, item.id]);
      setSaved({ item, text });
      // La fila desaparece: el foco vuelve al principio de la lista y no se pierde.
      headingRef.current?.focus({ preventScroll: true });
    } catch {
      setFailed(item.id);
    } finally {
      setSaving((ids) => ids.filter((id) => id !== item.id));
    }
  };
  const undo = async () => {
    if (!saved) return;
    const { item } = saved;
    setSaved(null);
    try {
      const now = useMediaStore.getState().getItemById(item.id)?.completedAt ?? '';
      if (now !== (item.completedAt ?? ''))
        await updateItem(item.id, { completedAt: item.completedAt ?? '' });
      remember(readUnknown().filter((id) => id !== item.id));
      headingRef.current?.focus({ preventScroll: true });
    } catch {
      setSaved({ item, text: 'No se pudo deshacer. Inténtalo de nuevo.' });
    }
  };

  if (!pending.length && !discarded.length && !saved) return null;
  return (
    <Panel tone="subtle" className="p-5 sm:p-6">
      <h2 ref={headingRef} tabIndex={-1} className="kata-title-section outline-none">
        Revisar fechas
      </h2>
      <p className="kata-copy mt-2">
        {pending.length > 0
          ? `Hay ${pending.length === 1 ? '1 título sin fecha de fin o con la del día en que se guardó' : `${pending.length} títulos sin fecha de fin o con la del día en que se guardaron`}. Dinos cuándo fue y el resumen será exacto.`
          : 'No queda ninguna fecha por revisar.'}
      </p>

      <div role="status">
        {saved && (
          <p className="kata-notice mt-4 flex flex-wrap items-center justify-between gap-2">
            <span className="min-w-0 break-words">
              <strong className="text-white">{saved.item.title}</strong>: {saved.text}
            </span>
            <Button variant="ghost" size="sm" onClick={() => void undo()}>
              Deshacer
            </Button>
          </p>
        )}
      </div>

      {pending.length > 0 && (
        <ul className="mt-5 divide-y divide-[var(--kata-border)]">
          {pending.slice(0, limit).map((item) => (
            <ReviewRow
              key={item.id}
              item={item}
              year={year}
              currentYear={currentYear}
              otherYear={otherYear}
              onOtherYear={setOtherYear}
              busy={saving.includes(item.id)}
              failed={failed === item.id}
              onSave={(completedAt, text) => void save(item, completedAt, text)}
              onEdit={() => setEditing(item)}
            />
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2 empty:hidden">
        {pending.length > limit && (
          <Button
            variant="secondary"
            size="sm"
            className="mt-4"
            onClick={() => setLimit((value) => value + 20)}
          >
            Ver más ({pending.length - limit})
          </Button>
        )}
        {discarded.length > 0 && (
          <Button variant="ghost" size="sm" className="mt-4" onClick={() => remember([])}>
            Volver a ver {discarded.length === 1 ? 'el' : `los ${discarded.length}`} que no
            recordabas
          </Button>
        )}
      </div>
      {editing && (
        <EditItemModal key={editing.id} item={editing} isOpen onClose={() => setEditing(null)} />
      )}
    </Panel>
  );
}

function ReviewRow({
  item,
  year,
  currentYear,
  otherYear,
  onOtherYear,
  busy,
  failed,
  onSave,
  onEdit,
}: {
  item: MediaItem;
  year: number;
  currentYear: number;
  otherYear: number;
  onOtherYear: (year: number) => void;
  busy: boolean;
  failed: boolean;
  onSave: (completedAt: string, text: string) => void;
  onEdit: () => void;
}) {
  const [choosing, setChoosing] = useState(false);
  // Al volver, el foco regresa al botón que abrió la elección.
  const [returned, setReturned] = useState(false);
  const saveYear = (value: number) => onSave(yearOnlyDate(value), `terminado en ${value}`);
  return (
    <li aria-busy={busy} className="flex flex-col gap-3 py-4 md:flex-row md:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <MediaCover
          src={item.coverUrl}
          alt=""
          width={40}
          height={56}
          className="h-14 w-10 shrink-0 rounded object-cover"
        />
        <div className="min-w-0">
          <h3 className="kata-title-dialog line-clamp-2">{item.title}</h3>
          <p className="text-sm text-[var(--text-secondary)]">
            {item.completedAt
              ? `Lo guardaste el ${longDate(item.completedAt)}`
              : 'Terminado, sin fecha'}
          </p>
          {failed && (
            <p role="alert" className="text-sm text-[var(--kata-danger)]">
              No se pudo guardar. Inténtalo de nuevo.
            </p>
          )}
        </div>
      </div>
      {choosing ? (
        <div
          role="group"
          aria-label={`Año en que terminaste ${item.title}`}
          className="flex flex-wrap items-center gap-2"
        >
          <div className="w-28">
            <NativeSelect
              autoFocus
              aria-label="Año"
              value={otherYear}
              disabled={busy}
              onChange={(event) => onOtherYear(Number(event.target.value))}
            >
              {Array.from({ length: 80 }, (_, i) => currentYear - i)
                .filter((option) => option !== year)
                .map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
            </NativeSelect>
          </div>
          <Button size="sm" isLoading={busy} onClick={() => saveYear(otherYear)}>
            Guardar
          </Button>
          <Button variant="ghost" size="sm" disabled={busy} onClick={onEdit}>
            Sé el día
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => {
              setChoosing(false);
              setReturned(true);
            }}
          >
            Volver
          </Button>
        </div>
      ) : (
        <div
          role="group"
          aria-label={`Cuándo terminaste ${item.title}`}
          className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
        >
          {item.completedAt && (
            <Button
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => {
                const day = toDateInput(new Date(item.completedAt!));
                onSave(confirmedDay(day), `terminado el ${longDate(item.completedAt!)}`);
              }}
            >
              Fue ese día
            </Button>
          )}
          <Button variant="secondary" size="sm" disabled={busy} onClick={() => saveYear(year)}>
            {year === currentYear ? 'Este año' : `En ${year}`}
          </Button>
          <Button
            autoFocus={returned}
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() => setChoosing(true)}
          >
            Otro año
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => onSave('', 'sin fecha. No contará en ningún año')}
          >
            No me acuerdo
          </Button>
        </div>
      )}
    </li>
  );
}

function TitleGrid({ summary }: { summary: YearSummary }) {
  const { visible, hasMore, sentinelRef } = useIncrementalList(summary.items, String(summary.year));
  return (
    <section aria-labelledby="summary-titles">
      <h2 id="summary-titles" className="kata-title-section mb-4">
        {summary.total === 1 ? 'El título' : 'Los títulos'}
      </h2>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 sm:gap-6">
        {visible.map((item) => (
          <KataCard key={item.id} item={item} />
        ))}
      </div>
      {hasMore && <div ref={sentinelRef} aria-hidden="true" className="h-px" />}
    </section>
  );
}
