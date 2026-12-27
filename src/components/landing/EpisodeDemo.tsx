'use client';
import { useRef, useState } from 'react';
import { RotateCcw, Undo2 } from 'lucide-react';
import { MediaCover } from '@/components/media/MediaCover';
import { Button } from '@/components/ui/Button';
import { nextStep, progressLabel, type Seasons } from '@/lib/utils/progress';
import type { MediaProgress } from '@/types/media';

const SEASONS: Seasons = [8, 10, 10, 10, 8].map((episodes, index) => ({
  number: index + 1,
  episodes,
}));
const START: MediaProgress = { season: 2, current: 5, total: 10 };

/** El «+1 episodio» de Inicio, con las mismas reglas: al acabar la temporada pasa a la siguiente. */
export function EpisodeDemo() {
  const [history, setHistory] = useState([START]);
  const add = useRef<HTMLButtonElement>(null);
  const progress = history[history.length - 1];

  function undo() {
    setHistory(history.slice(0, -1));
    // El botón desaparece con el último paso: sin esto, el teclado volvería al principio.
    if (history.length === 2) add.current?.focus();
  }

  const step = nextStep('SERIES', progress, SEASONS);
  const total = progress.total ?? 0;
  return (
    <div className="kata-panel relative isolate overflow-clip p-0">
      <MediaCover
        src="https://image.tmdb.org/t/p/w1280/aJtG4txtmiRHwAAqENQHZvBs6kY.jpg"
        alt=""
        fill
        sizes="(max-width: 1440px) 100vw, 1392px"
        className="kata-landing-backdrop -z-20 object-cover object-top"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/70 to-black/10"
      />
      <div className="flex min-h-[30rem] flex-col justify-end p-5 sm:min-h-[36rem] sm:p-10">
        <h3 className="text-lg font-semibold sm:text-xl">The Bear</h3>
        <p
          className="mt-1 text-[clamp(1.375rem,7.1vw,1.75rem)] font-bold leading-tight tracking-tight tabular-nums sm:text-6xl"
          aria-live="polite"
        >
          {progressLabel('SERIES', progress)}
        </p>
        <div aria-hidden="true" className="mt-6 flex gap-1 sm:gap-2">
          {Array.from({ length: total }, (_, index) => (
            <span
              key={`${progress.season}-${index}`}
              className="kata-landing-episode"
              data-seen={index < progress.current}
            />
          ))}
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          {step ? (
            <Button ref={add} size="lg" onClick={() => setHistory([...history, step])}>
              +1 episodio
            </Button>
          ) : (
            <Button size="lg" onClick={() => setHistory([START])}>
              <RotateCcw size={18} aria-hidden="true" />
              Empezar otra vez
            </Button>
          )}
          {history.length > 1 && step && (
            <Button size="lg" variant="secondary" onClick={undo}>
              <Undo2 size={18} aria-hidden="true" />
              Deshacer
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
