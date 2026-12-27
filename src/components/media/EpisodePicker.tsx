'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, CheckCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Chip, RadioChoice } from '@/components/ui/Choice';
import { NativeSelect } from '@/components/ui/Field';
import { useEpisodeNames } from '@/hooks/useEpisodeNames';
import { episodesSeen, type Seasons } from '@/lib/utils/progress';
import type { MediaProgress } from '@/types/media';

// Con más, las pastillas ocupan media pantalla del móvil.
const MAX_CHIPS = 12;

/** Las temporadas y episodios de verdad: se toca el último visto, sin escribir números. */
export function EpisodePicker({
  name,
  showId,
  seasons,
  value,
  onChange,
}: {
  name: string;
  showId?: string;
  seasons: Seasons;
  value: MediaProgress | null;
  onChange: (progress: MediaProgress) => void;
}) {
  // Mirar otra temporada no cambia nada hasta que se toca un episodio.
  const [shown, setShown] = useState(value?.season ?? seasons[0].number);
  const season = seasons.find((s) => s.number === shown) ?? seasons[0];
  const names = useEpisodeNames(showId, season.number);
  const list = useRef<HTMLDivElement>(null);

  const last = !value?.season
    ? 0
    : season.number < value.season
      ? season.episodes
      : season.number === value.season
        ? value.current
        : 0;
  const isCurrent = season.number === value?.season;
  const choose = (current: number) =>
    onChange({ current, total: season.episodes, season: season.number });

  // Al abrir o cambiar de temporada se enseña por dónde va, no siempre el primero.
  useEffect(() => {
    const box = list.current;
    const row = box?.querySelector<HTMLElement>('label:has(input:checked)');
    if (box) box.scrollTop = row ? Math.max(0, row.offsetTop - box.clientHeight / 3) : 0;
  }, [season.number]);

  const seen = value ? episodesSeen(value, seasons) : 0;
  const all = seasons.reduce((sum, s) => sum + s.episodes, 0);

  return (
    <div className="space-y-4">
      {seasons.length > MAX_CHIPS ? (
        <NativeSelect
          aria-label="Temporada"
          value={season.number}
          onChange={(e) => setShown(Number(e.target.value))}
        >
          {seasons.map((s) => (
            <option key={s.number} value={s.number}>
              Temporada {s.number}
            </option>
          ))}
        </NativeSelect>
      ) : (
        seasons.length > 1 && (
          <div role="group" aria-label="Temporada" className="flex flex-wrap gap-1">
            {seasons.map((s) => (
              <Chip
                key={s.number}
                selected={s.number === season.number}
                aria-label={`Temporada ${s.number}`}
                onClick={() => setShown(s.number)}
              >
                T{s.number}
              </Chip>
            ))}
          </div>
        )
      )}
      <div
        ref={list}
        role="radiogroup"
        aria-label={`Último episodio visto de la temporada ${season.number}`}
        className="relative max-h-80 space-y-2 overflow-y-auto overscroll-contain p-1"
      >
        {Array.from({ length: season.episodes }, (_, index) => {
          const number = index + 1;
          const checked = isCurrent && number === last;
          const seenBefore = number <= last && !checked;
          return (
            <RadioChoice
              key={`${season.number}-${number}`}
              name={name}
              className="relative"
              checked={checked}
              aria-label={`Episodio ${number}${names[index] ? `: ${names[index]}` : ''}${seenBefore ? ', visto' : ''}`}
              onChange={() => choose(number)}
            >
              <span className="w-6 shrink-0 tabular-nums">{number}</span>
              <span className="min-w-0 truncate">{names[index] || `Episodio ${number}`}</span>
              {seenBefore && (
                <Check size={16} aria-hidden="true" className="ml-auto shrink-0 opacity-60" />
              )}
            </RadioChoice>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-xs text-[var(--text-secondary)]">
          {seen ? `Llevas ${seen} de ${all} episodios.` : `${all} episodios en total.`}
        </p>
        {last < season.episodes && (
          <Button variant="ghost" size="sm" onClick={() => choose(season.episodes)}>
            <CheckCheck size={16} aria-hidden="true" />
            Temporada entera
          </Button>
        )}
      </div>
    </div>
  );
}
