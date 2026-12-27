'use client';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { StarRating } from '@/components/ui/StarRating';
import { useMediaStore } from '@/lib/store';
import { formatScore, isInProgress } from '@/lib/utils/dashboard';
import type { MediaItem } from '@/types/media';

/** Aparece con el título ya terminado: puntuar es un toque más y se puede dejar pasar. */
export function FinishDialog({
  item,
  onClose,
  onWriteReview,
}: {
  item: MediaItem;
  onClose: () => void;
  onWriteReview: () => void;
}) {
  const updateItem = useMediaStore((state) => state.updateItem);
  const [rating, setRating] = useState(item.rating);
  const [busy, setBusy] = useState(false);
  const save = async (changes: Partial<MediaItem>, message: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await updateItem(item.id, changes);
      toast.success(message);
      onClose();
    } catch {
      setRating(item.rating);
      toast.error('No se pudo guardar. Inténtalo de nuevo.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal isOpen onClose={onClose} title={item.type === 'MOVIE' ? 'Vista' : 'Terminado'} size="sm">
      <div className="space-y-5">
        <p className="kata-copy">
          ¿Qué te ha parecido <strong className="text-white">{item.title}</strong>?
        </p>
        <StarRating
          value={rating}
          onChange={(value) => {
            setRating(value);
            void save(
              { rating: value },
              value === null ? 'Puntuación quitada' : `Le has puesto un ${formatScore(value)}`,
            );
          }}
        />
        <div className="kata-action-row">
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() =>
              void save(
                { status: item.status },
                isInProgress(item) ? 'Sigue en curso' : 'Sigue pendiente',
              )
            }
          >
            Deshacer
          </Button>
          <Button variant="secondary" disabled={busy} onClick={onWriteReview}>
            Escribir una nota
          </Button>
        </div>
      </div>
    </Modal>
  );
}
