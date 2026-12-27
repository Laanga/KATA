'use client';
import { useId, useState } from 'react';
import { Chip } from '@/components/ui/Choice';
import { TextInput } from '@/components/ui/Field';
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
  // Lo que se va escribiendo: a medias aún no es una fecha válida y no se puede perder.
  const [draft, setDraft] = useState<string | null>(null);
  const today = toDateInput(new Date());
  const yearOnly = isYearOnly(value);
  const savedDay = value && !yearOnly ? toDateInput(new Date(value)) : '';
  const day = draft ?? savedDay;
  const invalid = !!day && (day > today || day < OLDEST);
  const option = picking ? 'other' : !value ? 'unknown' : savedDay === today ? 'today' : 'other';

  const choose = (completedAt: string) => {
    setPicking(false);
    setDraft(null);
    onChange(completedAt);
  };
  const write = (next: string) => {
    setPicking(true);
    setDraft(next);
    if (!next) onChange('');
    else if (next >= OLDEST && next <= today) onChange(confirmedDay(next));
  };

  const hint = invalid
    ? 'Elige un día entre 1900 y hoy.'
    : yearOnly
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
        <Chip selected={option === 'other'} onClick={() => setPicking(true)}>
          Otra fecha
        </Chip>
        <Chip selected={option === 'unknown'} onClick={() => choose('')}>
          No me acuerdo
        </Chip>
      </div>
      {option === 'other' && (
        <TextInput
          type="date"
          aria-label="Fecha en que lo terminaste"
          aria-invalid={invalid || undefined}
          aria-describedby={hint ? `${id}-hint` : undefined}
          min={OLDEST}
          max={today}
          value={day}
          onChange={(event) => write(event.target.value)}
          className="mt-3 sm:max-w-56"
        />
      )}
      {hint && (
        <p id={`${id}-hint`} className="mt-2 text-sm text-[var(--text-secondary)]">
          {hint}
        </p>
      )}
    </div>
  );
}
