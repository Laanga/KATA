'use client';
import { useId, useState } from 'react';
import { NativeSelect } from '@/components/ui/Field';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useEpisodeNames } from '@/hooks/useEpisodeNames';
import { episodesSeen, type Seasons } from '@/lib/utils/progress';
import type { MediaProgress } from '@/types/media';

/** Temporada y episodio con las opciones de verdad: dos toques, sin escribir ni recorrer listas. */
export function EpisodeSelect({
  showId,
  seasons,
  value,
  onChange,
}: {
  showId?: string;
  seasons: Seasons;
  value: MediaProgress | null;
  onChange: (progress: MediaProgress | null) => void;
}) {
  const id = useId();
  const [saved] = useState(value);
  const season = seasons.find((s) => s.number === value?.season) ?? seasons[0];
  const names = useEpisodeNames(showId, season.number);
  const name = value ? names[value.current - 1] : undefined;
  const seen = value ? episodesSeen(value, seasons) : 0;
  const all = seasons.reduce((sum, s) => sum + s.episodes, 0);

  function chooseSeason(number: number) {
    const next = seasons.find((s) => s.number === number)!;
    // Al volver a la temporada guardada se recupera su episodio.
    const current = saved?.season === number ? saved.current : 1;
    onChange({ current, total: next.episodes, season: number });
  }

  return (
    <div className="space-y-3">
      {/* Cada opción ya dice qué es. En pantallas muy estrechas no caben en una fila. */}
      <div className="grid gap-3 min-[380px]:grid-cols-2">
        <div>
          <label htmlFor={`${id}-season`} className="sr-only">
            Temporada
          </label>
          <NativeSelect
            id={`${id}-season`}
            value={season.number}
            onChange={(e) => chooseSeason(Number(e.target.value))}
          >
            {seasons.map((s) => (
              <option key={s.number} value={s.number}>
                Temporada {s.number}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div>
          <label htmlFor={`${id}-episode`} className="sr-only">
            Episodio
          </label>
          <NativeSelect
            id={`${id}-episode`}
            aria-describedby={`${id}-summary`}
            value={value?.current ?? ''}
            onChange={(e) =>
              onChange(
                e.target.value
                  ? {
                      current: Number(e.target.value),
                      total: season.episodes,
                      season: season.number,
                    }
                  : null,
              )
            }
          >
            {season === seasons[0] && <option value="">Sin empezar</option>}
            {Array.from({ length: season.episodes }, (_, index) => (
              <option key={index + 1} value={index + 1}>
                Episodio {index + 1}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>
      <ProgressBar percent={all ? (seen / all) * 100 : null} />
      <p
        id={`${id}-summary`}
        role="status"
        className="text-xs leading-5 text-[var(--text-secondary)]"
      >
        {value ? (
          <>
            Has visto hasta{' '}
            {name ? <span className="text-white">«{name}»</span> : `el episodio ${value.current}`}.
            Llevas {seen} de {all}.
          </>
        ) : (
          'Elige el último episodio que has visto.'
        )}
      </p>
    </div>
  );
}
