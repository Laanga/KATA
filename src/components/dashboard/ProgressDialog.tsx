'use client';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { MediaCover } from '@/components/media/MediaCover';
import { ProgressField } from '@/components/media/ProgressField';
import { useTitleDetails } from '@/hooks/useTitleDetails';
import { useMediaStore } from '@/lib/store';
import { isProgressEnd, progressLabel, sameProgress } from '@/lib/utils/progress';
import type { MediaItem } from '@/types/media';

/** Apuntar por dónde va sin abrir la edición completa. */
export function ProgressDialog({
  item,
  onClose,
  onFinish,
}: {
  item: MediaItem;
  onClose: () => void;
  /** Lo marca como terminado; quien abre el diálogo decide qué enseñar después. */
  onFinish: () => Promise<unknown>;
}) {
  const updateItem = useMediaStore((state) => state.updateItem);
  // Solo en series hace falta la ficha para saber si queda otra temporada.
  const { details } = useTitleDetails(item.type === 'SERIES' ? item : null);
  const [progress, setProgress] = useState(item.progress ?? null);
  const [busy, setBusy] = useState(false);
  const [ended, setEnded] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (sameProgress(progress, item.progress)) return onClose();
    setBusy(true);
    try {
      await updateItem(item.id, { progress });
      if (isProgressEnd(item.type, progress, details?.seasons)) {
        setEnded(true);
      } else {
        toast.success(
          progress
            ? `"${item.title}": ${progressLabel(item.type, progress)}`
            : `"${item.title}": progreso borrado`,
        );
        onClose();
      }
    } catch {
      toast.error('No se pudo guardar. Inténtalo de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  async function finish() {
    if (busy) return;
    setBusy(true);
    try {
      await onFinish();
    } finally {
      setBusy(false);
    }
  }

  if (ended)
    return (
      <Modal isOpen onClose={onClose} title="Has llegado al final" size="sm">
        <div className="space-y-5">
          <p className="kata-copy" role="status">
            Progreso guardado. ¿Marcas <strong className="text-white">{item.title}</strong> como
            terminado?
          </p>
          <div className="kata-action-row">
            {/* Recibe el foco para que repetir Intro al guardar no lo dé por terminado. */}
            <Button variant="ghost" autoFocus disabled={busy} onClick={onClose}>
              Todavía no
            </Button>
            <Button isLoading={busy} onClick={() => void finish()}>
              Marcar como terminado
            </Button>
          </div>
        </div>
      </Modal>
    );

  return (
    <Modal isOpen onClose={onClose} title="¿Por dónde vas?" size="sm">
      <form onSubmit={save} className="space-y-5">
        <div className="flex items-center gap-4">
          <MediaCover
            src={item.coverUrl}
            alt=""
            width={56}
            height={84}
            className="h-21 w-14 shrink-0 rounded-lg object-cover"
          />
          <p className="kata-title-dialog line-clamp-2 min-w-0">{item.title}</p>
        </div>
        <ProgressField media={item} value={progress} onChange={setProgress} hideLegend />
        <div className="kata-action-row">
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" isLoading={busy}>
            Guardar
          </Button>
        </div>
      </form>
    </Modal>
  );
}
