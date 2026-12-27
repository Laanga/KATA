'use client';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/Button';

import { MediaCover as Image } from './MediaCover';
import { useState } from 'react';
import { Star, MoreVertical, Trash2, Edit } from 'lucide-react';
import { MediaItem } from '@/types/media';
import { TYPE_COLORS, STATUS_LABELS, STATUS_COLORS, typeColor } from '@/lib/utils/constants';
import { formatScore } from '@/lib/utils/dashboard';
import { useMediaStore } from '@/lib/store';
import { EditItemModal } from './EditItemModal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import toast from 'react-hot-toast';

interface KataCardProps {
  item: MediaItem;
}

export function KataCard({ item }: KataCardProps) {
  const [showActions, setShowActions] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  const deleteItem = useMediaStore((state) => state.deleteItem);

  // La inclinación y el resto del hover son CSS (`.kata-card` en globals.css); aquí solo se
  // publica la posición del puntero, de -1 a 1 desde el centro de la tarjeta.
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--pointer-x', String(((e.clientX - rect.left) / rect.width) * 2 - 1));
    card.style.setProperty('--pointer-y', String(((e.clientY - rect.top) / rect.height) * 2 - 1));
  };

  const handleDeleteConfirm = async () => {
    try {
      await deleteItem(item.id);
      toast.success(`"${item.title}" eliminado de tu biblioteca`);
    } catch (error) {
      toast.error('No se pudo eliminar. Inténtalo de nuevo.');
      throw error;
    }
  };

  const handleEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsEditModalOpen(true);
    setShowActions(false);
  };

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsDeleteDialogOpen(true);
    setShowActions(false);
  };

  return (
    <>
      <div
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setShowActions(false)}
        data-coverless={!item.coverUrl || undefined}
        className="kata-card kata-media-surface group relative aspect-[2/3] w-full overflow-hidden"
        style={{ transformStyle: 'preserve-3d' }}
      >
        <div className="kata-card-image absolute inset-0">
          <Image
            src={item.coverUrl}
            alt={item.title}
            fallback="/placeholder-card.svg"
            fill
            className="object-cover"
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
          />
        </div>

        <div
          className="absolute top-2 right-2 h-2.5 w-2.5 rounded-full"
          style={{
            backgroundColor: TYPE_COLORS[item.type],
            boxShadow: `0 0 0 4px ${typeColor(item.type, 15)}, 0 0 14px ${TYPE_COLORS[item.type]}`,
          }}
        />

        <div
          className="kata-card-overlay absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/95 via-black/70 to-transparent p-4"
          style={{ transform: 'translateZ(20px)' }}
        >
          <h3 className="kata-title-dialog line-clamp-2 mb-1">{item.title}</h3>

          <p className="text-xs text-[var(--text-secondary)] mb-1 line-clamp-1">
            {item.author || item.platform || item.releaseYear}
          </p>

          {item.rating !== null && (
            <div className="flex items-center gap-1 text-[var(--accent-warning)] mb-2">
              <Star size={14} fill="currentColor" aria-hidden="true" />
              <span className="text-sm font-medium">{formatScore(item.rating)}</span>
            </div>
          )}

          <div
            className="text-xs font-medium mb-3 transition-colors"
            style={{ color: STATUS_COLORS[item.status] }}
          >
            {STATUS_LABELS[item.status]}
          </div>

          <div className="flex items-center justify-between kata-card-actions">
            <IconButton
              variant="secondary"

              onClick={handleEdit}
              label="Editar"
            >
              <Edit size={16} />
            </IconButton>
            <IconButton
              variant="secondary"

              onClick={() => setShowActions(!showActions)}
              label="Más opciones"
            >
              <MoreVertical size={16} />
            </IconButton>
          </div>

          {showActions && (
            <div className="kata-popover absolute bottom-12 right-4 p-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
              <Button variant="danger" onClick={handleDeleteClick} className="w-full justify-start">
                <Trash2 size={16} />
                Eliminar
              </Button>
            </div>
          )}
        </div>

        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
          <div
            className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000"
            style={{ transform: 'skewX(-20deg)' }}
          />
        </div>
      </div>

      {isEditModalOpen && (
        <EditItemModal
          item={item}
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
        />
      )}

      <ConfirmDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onConfirm={handleDeleteConfirm}
        title="Eliminar título"
        message={`¿Estás seguro de que quieres eliminar "${item.title}" de tu biblioteca? Esta acción no se puede deshacer.`}
        confirmText="Eliminar"
        cancelText="Cancelar"
        variant="danger"
      />
    </>
  );
}
