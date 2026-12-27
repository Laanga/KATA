'use client';
import { useState } from 'react';
import { Plus, Check } from 'lucide-react';
import { MediaCover } from './MediaCover';
import type { MediaResult } from '@/lib/media/results';
import { Button, MediaButton } from '../ui/Button';
export function DiscoverCard({
  item,
  onAdd,
  onOpen,
  isInLibrary = false,
}: {
  item: MediaResult;
  onAdd: () => Promise<void>;
  /** Abre la ficha: la portada y el título informan, el botón guarda. */
  onOpen: () => void;
  isInLibrary?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <article className="w-40 sm:w-48 shrink-0">
      <MediaButton aria-label={`Ver ficha de ${item.title}`} onClick={onOpen}>
        <span className="relative block aspect-[2/3]">
          <MediaCover
            src={item.coverUrl || ''}
            alt=""
            fill
            sizes="192px"
            className="object-cover"
          />
        </span>
        <span className="block p-3">
          <span className="kata-title-dialog line-clamp-2 min-h-14">{item.title}</span>
          <span className="block text-xs text-[var(--text-secondary)] mt-2">
            {item.releaseDate
              ? new Date(item.releaseDate).toLocaleDateString('es-ES', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                  timeZone: 'UTC',
                })
              : item.year || 'Fecha por confirmar'}
          </span>
        </span>
      </MediaButton>
      <Button
        size="sm"
        variant="outline"
        className="mt-2 w-full"
        aria-label={`${isInLibrary ? 'Guardado' : 'Guardar'}: ${item.title}`}
        isLoading={busy}
        disabled={isInLibrary}
        onClick={async () => {
          if (busy) return;
          setBusy(true);
          try {
            await onAdd();
          } catch {
            /* The page reports the error. */
          } finally {
            setBusy(false);
          }
        }}
      >
        {isInLibrary ? (
          <>
            <Check size={14} aria-hidden="true" />
            Guardado
          </>
        ) : (
          <>
            <Plus size={14} aria-hidden="true" />
            Guardar
          </>
        )}
      </Button>
    </article>
  );
}
