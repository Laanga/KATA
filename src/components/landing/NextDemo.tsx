'use client';
import { useState } from 'react';
import { Shuffle } from 'lucide-react';
import { MediaCover } from '@/components/media/MediaCover';
import { Button } from '@/components/ui/Button';
import { TYPE_LABELS } from '@/lib/utils/constants';
import type { MediaType } from '@/types/media';
import { GOOGLE_BOOKS, IGDB, TMDB } from './covers';

const PENDING: { type: MediaType; title: string; cover: string }[] = [
  { type: 'GAME', title: 'Celeste', cover: `${IGDB}/cob9dh.jpg` },
  { type: 'MOVIE', title: 'Whiplash', cover: `${TMDB}/yIPBzo2xF6M8bkytzIikiz18XTg.jpg` },
  { type: 'BOOK', title: 'El marciano', cover: `${GOOGLE_BOOKS}HyIXBQAAQBAJ` },
  { type: 'SERIES', title: 'Chernobyl', cover: `${TMDB}/hlLXt2tOPT6RRnjiUmoxyG1LTFi.jpg` },
  { type: 'GAME', title: 'Disco Elysium', cover: `${IGDB}/co1sfj.jpg` },
];

/** «¿Y ahora qué?» de Inicio: un pendiente cada vez, y otro si no apetece. */
export function NextDemo() {
  const [turn, setTurn] = useState(0);
  const item = PENDING[turn % PENDING.length];
  return (
    <div className="flex items-center gap-4 sm:gap-10">
      <div className="kata-deck" aria-hidden="true">
        {PENDING.map(({ title, cover }, index) => (
          <div
            key={title}
            className="kata-media-surface"
            data-place={(index - turn + PENDING.length * (turn + 1)) % PENDING.length}
          >
            <MediaCover src={cover} alt="" fill sizes="180px" className="object-cover" />
          </div>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div aria-live="polite" className="min-h-20">
          <p className="text-sm text-[var(--text-secondary)]">
            {TYPE_LABELS[item.type]} de tus pendientes
          </p>
          <p className="kata-title-section mt-1">{item.title}</p>
        </div>
        <Button variant="secondary" className="mt-4" onClick={() => setTurn(turn + 1)}>
          <Shuffle size={16} aria-hidden="true" />
          Otro
        </Button>
      </div>
    </div>
  );
}
