'use client';
import { Chip } from '@/components/ui/Choice';
import { STATUS_LABELS, VALID_STATUSES } from '@/lib/utils/constants';
import type { MediaStatus, MediaType } from '@/types/media';

/** Todos los estados a la vista: se cambia con un toque, sin abrir un desplegable. */
export function StatusPicker({
  type,
  value,
  onChange,
}: {
  type: MediaType;
  value: MediaStatus;
  onChange: (status: MediaStatus) => void;
}) {
  return (
    <div role="group" aria-label="Estado" className="flex flex-wrap gap-1">
      {VALID_STATUSES[type].map((status) => (
        <Chip key={status} selected={value === status} onClick={() => onChange(status)}>
          {STATUS_LABELS[status]}
        </Chip>
      ))}
    </div>
  );
}
