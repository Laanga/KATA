'use client';
import { useId, useState } from 'react';
import { Chip } from '@/components/ui/Choice';
import { DatePicker } from '@/components/ui/DatePicker';
import type { MediaType } from '@/types/media';
import { confirmedDay, isYearOnly, toDateInput } from '@/lib/utils/yearSummary';

const OLDEST = '1900-01-01';

/** Solo avisa cuando la persona elige: la fecha automática sigue siendo reconocible como tal. */
export function FinishDateField({
  type,
  value,
  onChange,
}: {
  type: MediaType;
  /** Fecha ISO, o cadena vacía si no se sabe cuándo se terminó. */
  value: string;
  onChange: (completedAt: string) => void;
}) {
  const id = useId();
  const [picking, setPicking] = useState(false);
  const [open, setOpen] = useState(false);
  const now = new Date();
  const today = toDateInput(now);
  const yesterday = toDateInput(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const yearOnly = isYearOnly(value);
  const day = value && !yearOnly ? toDateInput(new Date(value)) : '';
  const option = picking
    ? 'other'
    : !value
      ? 'unknown'
      : day === today
        ? 'today'
        : day === yesterday
          ? 'yesterday'
          : 'other';

  const choose = (completedAt: string) => {
    setPicking(false);
    setOpen(false);
    onChange(completedAt);
  };

  const hint = yearOnly
    ? `Solo sabemos que fue en ${new Date(value).getFullYear()}. Si recuerdas el día, elígelo.`
    : !value
      ? 'Sin fecha no contará en el resumen de ningún año.'
      : null;

  return (
    <div role="group" aria-labelledby={`${id}-label`}>
      <p id={`${id}-label`} className="kata-label">
        {type === 'MOVIE' ? '¿Cuándo la viste?' : '¿Cuándo lo terminaste?'}
      </p>
      <div className="flex flex-wrap gap-1">
        <Chip selected={option === 'today'} onClick={() => choose(confirmedDay(today))}>
          Hoy
        </Chip>
        <Chip selected={option === 'yesterday'} onClick={() => choose(confirmedDay(yesterday))}>
          Ayer
        </Chip>
        <Chip
          selected={option === 'other'}
          onClick={() => {
            setPicking(true);
            setOpen(true);
          }}
        >
          Otra fecha
        </Chip>
        <Chip selected={option === 'unknown'} onClick={() => choose('')}>
          No me acuerdo
        </Chip>
      </div>
      {option === 'other' && (
        <DatePicker
          label={type === 'MOVIE' ? 'Día en que la viste' : 'Día en que lo terminaste'}
          value={day}
          onChange={(next) => {
            setPicking(true);
            onChange(confirmedDay(next));
          }}
          min={OLDEST}
          max={today}
          startAt={yearOnly ? toDateInput(new Date(value)) : undefined}
          open={open}
          onOpenChange={setOpen}
          className="mt-3"
        />
      )}
      {hint && <p className="mt-2 text-sm text-[var(--text-secondary)]">{hint}</p>}
    </div>
  );
}
