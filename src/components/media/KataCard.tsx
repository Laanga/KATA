'use client';

import { useState } from 'react';
import { Star } from 'lucide-react';
import { MediaButton } from '@/components/ui/Button';
import { TYPE_COLORS, statusLabel, STATUS_COLORS, typeColor } from '@/lib/utils/constants';
import { formatScore, isInProgress } from '@/lib/utils/dashboard';
import { hasProgress, shortProgressLabel } from '@/lib/utils/progress';
import type { MediaItem } from '@/types/media';
import { EditItemModal } from './EditItemModal';
import { MediaCover as Image } from './MediaCover';

/** Toda la tarjeta abre la edición; eliminar está dentro, para no tapar la portada. */
export function KataCard({ item }: { item: MediaItem }) {
  const [isEditing, setIsEditing] = useState(false);

  // La inclinación y el resto del hover son CSS (`.kata-card` en globals.css); aquí solo se
  // publica la posición del puntero, de -1 a 1 desde el centro de la tarjeta.
  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--pointer-x', String(((e.clientX - rect.left) / rect.width) * 2 - 1));
    card.style.setProperty('--pointer-y', String(((e.clientY - rect.top) / rect.height) * 2 - 1));
  };

  return (
    <>
      <MediaButton
        aria-label={`Editar ${item.title}`}
        onClick={() => setIsEditing(true)}
        onMouseMove={handleMouseMove}
        data-coverless={!item.coverUrl || undefined}
        className="kata-card aspect-[2/3]"
      >
        <span className="kata-card-image absolute inset-0">
          <Image
            src={item.coverUrl}
            alt=""
            fallback="/placeholder-card.svg"
            fill
            className="object-cover"
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
          />
        </span>

        <span
          className="absolute top-2 right-2 h-2.5 w-2.5 rounded-full"
          style={{
            backgroundColor: TYPE_COLORS[item.type],
            boxShadow: `0 0 0 4px ${typeColor(item.type, 15)}, 0 0 14px ${TYPE_COLORS[item.type]}`,
          }}
        />

        <span className="kata-card-overlay absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/95 via-black/45 via-35% to-transparent to-65% p-3 sm:p-4">
          <span className="kata-title-dialog line-clamp-2">{item.title}</span>
          <span className="mt-1 flex items-center justify-between gap-2 text-xs font-medium">
            <span className="truncate" style={{ color: STATUS_COLORS[item.status] }}>
              {statusLabel(item.type, item.status)}
              {isInProgress(item) &&
                hasProgress(item.type) &&
                item.progress &&
                ` · ${shortProgressLabel(item.type, item.progress)}`}
            </span>
            {item.rating !== null && (
              <span className="flex shrink-0 items-center gap-1 text-[var(--accent-warning)]">
                <Star size={13} fill="currentColor" aria-hidden="true" />
                {formatScore(item.rating)}
              </span>
            )}
          </span>
        </span>
      </MediaButton>

      {isEditing && <EditItemModal item={item} isOpen onClose={() => setIsEditing(false)} />}
    </>
  );
}
