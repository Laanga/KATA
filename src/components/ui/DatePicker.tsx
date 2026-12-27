'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, IconButton } from './Button';
import { cn } from '@/lib/utils/cn';
import { toDateInput } from '@/lib/utils/yearSummary';

type View = 'days' | 'months' | 'years';

const WEEKDAYS = [
  ['L', 'lunes'],
  ['M', 'martes'],
  ['X', 'miércoles'],
  ['J', 'jueves'],
  ['V', 'viernes'],
  ['S', 'sábado'],
  ['D', 'domingo'],
];
const MONTHS = Array.from({ length: 12 }, (_, month) =>
  new Intl.DateTimeFormat('es', { month: 'long' }).format(new Date(2024, month, 1)),
);
const longDate = new Intl.DateTimeFormat('es', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// A mediodía, sumar días no se ve afectado por los cambios de hora.
const parse = (day: string) => {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date, 12);
};
const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12);
/** Mismo día de otro mes o, si no existe, el último: del 31 de marzo al 28 de febrero. */
const addMonths = (date: Date, months: number) => {
  const last = new Date(date.getFullYear(), date.getMonth() + months + 1, 0, 12);
  return new Date(
    last.getFullYear(),
    last.getMonth(),
    Math.min(date.getDate(), last.getDate()),
    12,
  );
};

/** Calendario propio para elegir un día `AAAA-MM-DD`. Se despliega en su sitio, sin tapar nada. */
export function DatePicker({
  label,
  value,
  onChange,
  min,
  max,
  startAt,
  open,
  onOpenChange,
  className,
}: {
  label: string;
  /** Día elegido, o cadena vacía. */
  value: string;
  onChange: (day: string) => void;
  min: string;
  max: string;
  /** Día por el que se abre si aún no hay ninguno elegido. */
  startAt?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const close = (day?: string) => {
    if (day) onChange(day);
    onOpenChange(false);
    trigger.current?.focus();
  };

  return (
    <div className={className}>
      <Button
        ref={trigger}
        variant="secondary"
        aria-label={value ? `${label}: ${longDate.format(parse(value))}` : label}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => onOpenChange(!open)}
        className="w-full justify-start sm:w-auto"
      >
        <CalendarDays size={18} aria-hidden="true" className="text-[var(--accent-primary)]" />
        {value ? capitalize(longDate.format(parse(value))) : 'Elige un día'}
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={cn('ml-auto transition-transform', open && 'rotate-180')}
        />
      </Button>
      {open && (
        <Calendar
          id={id}
          label={label}
          value={value}
          start={value || startAt || max}
          min={min}
          max={max}
          onPick={close}
          onDismiss={() => close()}
        />
      )}
    </div>
  );
}

function Calendar({
  id,
  label,
  value,
  start,
  min,
  max,
  onPick,
  onDismiss,
}: {
  id: string;
  label: string;
  value: string;
  start: string;
  min: string;
  max: string;
  onPick: (day: string) => void;
  onDismiss: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>('days');
  // Día con el foco del teclado; el mes y el año a la vista son los suyos.
  const [cursor, setCursor] = useState(() => parse(start));
  const moveFocus = useRef(true);
  const today = toDateInput(new Date());
  const cursorDay = toDateInput(cursor);
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const oldest = Number(min.slice(0, 4));
  const newest = Number(max.slice(0, 4));

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    panel.current?.querySelector<HTMLElement>('[data-cell][tabindex="0"]')?.focus();
  }, [cursorDay, view]);
  useEffect(() => {
    // Con llaves: en Chrome devuelve una promesa y React la tomaría por la función de limpieza
    panel.current?.scrollIntoView?.({ block: 'nearest' });
  }, []);

  const go = (date: Date, focus = false) => {
    const day = toDateInput(date);
    moveFocus.current = focus;
    setCursor(day < min ? parse(min) : day > max ? parse(max) : date);
  };
  const show = (next: View) => {
    moveFocus.current = true;
    setView(next);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      // Cierra el calendario, no el diálogo que lo contiene
      event.preventDefault();
      event.stopPropagation();
      onDismiss();
      return;
    }
    if (!(event.target as HTMLElement).dataset.cell) return;
    const weekday = (cursor.getDay() + 6) % 7;
    const moves: Record<View, Record<string, () => Date>> = {
      days: {
        ArrowLeft: () => addDays(cursor, -1),
        ArrowRight: () => addDays(cursor, 1),
        ArrowUp: () => addDays(cursor, -7),
        ArrowDown: () => addDays(cursor, 7),
        Home: () => addDays(cursor, -weekday),
        End: () => addDays(cursor, 6 - weekday),
        PageUp: () => addMonths(cursor, event.shiftKey ? -12 : -1),
        PageDown: () => addMonths(cursor, event.shiftKey ? 12 : 1),
      },
      months: {
        ArrowLeft: () => addMonths(cursor, -1),
        ArrowRight: () => addMonths(cursor, 1),
        ArrowUp: () => addMonths(cursor, -3),
        ArrowDown: () => addMonths(cursor, 3),
        PageUp: () => addMonths(cursor, -12),
        PageDown: () => addMonths(cursor, 12),
      },
      // Del más reciente al más antiguo: avanzar es ir hacia atrás en el tiempo
      years: {
        ArrowLeft: () => addMonths(cursor, 12),
        ArrowRight: () => addMonths(cursor, -12),
        ArrowUp: () => addMonths(cursor, 48),
        ArrowDown: () => addMonths(cursor, -48),
      },
    };
    const move = moves[view][event.key];
    if (!move) return;
    event.preventDefault();
    go(move(), true);
  };

  const step = view === 'months' ? 12 : 1;
  const edge = (months: number) =>
    toDateInput(addMonths(cursor, months)).slice(0, step > 1 ? 4 : 7);
  const canGoBack = edge(-step) >= min.slice(0, step > 1 ? 4 : 7);
  const canGoForward = edge(step) <= max.slice(0, step > 1 ? 4 : 7);
  const unit = step > 1 ? 'Año' : 'Mes';

  const first = new Date(year, month, 1, 12);
  const offset = (first.getDay() + 6) % 7;
  const length = new Date(year, month + 1, 0).getDate();
  const weeks = Array.from({ length: Math.ceil((offset + length) / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => {
      const date = week * 7 + weekday - offset + 1;
      return date >= 1 && date <= length ? new Date(year, month, date, 12) : null;
    }),
  );

  return (
    <div
      ref={panel}
      id={id}
      role="group"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="kata-calendar mt-3"
    >
      <div className="mb-2 flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={view !== 'days'}
          onClick={() => show(view === 'days' ? 'months' : view === 'months' ? 'years' : 'days')}
        >
          <span aria-live="polite">
            {view === 'days'
              ? `${capitalize(MONTHS[month])} ${year}`
              : view === 'months'
                ? year
                : 'Elige el año'}
          </span>
          {view !== 'years' && (
            <span className="sr-only">
              {view === 'days' ? ': cambiar mes o año' : ': cambiar año'}
            </span>
          )}
          <ChevronDown
            size={16}
            aria-hidden="true"
            className={cn('transition-transform', view === 'years' && 'rotate-180')}
          />
        </Button>
        {view !== 'years' && (
          <div className="ml-auto flex">
            <IconButton
              label={`${unit} anterior`}
              disabled={!canGoBack}
              onClick={() => go(addMonths(cursor, -step))}
            >
              <ChevronLeft size={18} />
            </IconButton>
            <IconButton
              label={`${unit} siguiente`}
              disabled={!canGoForward}
              onClick={() => go(addMonths(cursor, step))}
            >
              <ChevronRight size={18} />
            </IconButton>
          </div>
        )}
      </div>

      {view === 'days' && (
        <table
          role="grid"
          aria-label={`${MONTHS[month]} de ${year}`}
          className="w-full table-fixed"
        >
          <thead>
            <tr>
              {WEEKDAYS.map(([short, name]) => (
                <th key={name} scope="col" abbr={name} className="kata-calendar-weekday">
                  {short}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week, index) => (
              <tr key={index}>
                {week.map((date, weekday) => {
                  if (!date) return <td key={weekday} />;
                  const day = toDateInput(date);
                  return (
                    <td key={weekday} role="gridcell" aria-selected={day === value}>
                      <button
                        type="button"
                        data-cell="day"
                        tabIndex={day === cursorDay ? 0 : -1}
                        disabled={day < min || day > max}
                        aria-label={longDate.format(date)}
                        aria-current={day === today ? 'date' : undefined}
                        aria-pressed={day === value}
                        onClick={() => onPick(day)}
                        className="kata-calendar-cell"
                      >
                        {date.getDate()}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {view === 'months' && (
        <div role="group" aria-label={`Meses de ${year}`} className="grid grid-cols-3 gap-1">
          {MONTHS.map((name, index) => {
            const key = `${String(year).padStart(4, '0')}-${String(index + 1).padStart(2, '0')}`;
            return (
              <button
                key={name}
                type="button"
                data-cell="month"
                tabIndex={index === month ? 0 : -1}
                disabled={key < min.slice(0, 7) || key > max.slice(0, 7)}
                aria-pressed={key === value.slice(0, 7)}
                aria-current={key === today.slice(0, 7) ? 'date' : undefined}
                onClick={() => {
                  go(addMonths(cursor, index - month));
                  show('days');
                }}
                className="kata-calendar-cell"
              >
                {capitalize(name)}
              </button>
            );
          })}
        </div>
      )}

      {view === 'years' && (
        <div
          role="group"
          aria-label="Años"
          className="grid max-h-60 grid-cols-4 gap-1 overflow-y-auto overscroll-contain p-1"
        >
          {Array.from({ length: newest - oldest + 1 }, (_, index) => newest - index).map((item) => (
            <button
              key={item}
              type="button"
              data-cell="year"
              tabIndex={item === year ? 0 : -1}
              aria-pressed={String(item) === value.slice(0, 4)}
              aria-current={item === newest ? 'date' : undefined}
              onClick={() => {
                go(addMonths(cursor, (item - year) * 12));
                show('months');
              }}
              className="kata-calendar-cell"
            >
              {item}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
