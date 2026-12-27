'use client';
import { Chip } from '@/components/ui/Choice';
import { statusChoices, statusLabel } from '@/lib/utils/constants';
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
      {statusChoices(type, value).map((status) => (
        <Chip key={status} selected={value === status} onClick={() => onChange(status)}>
          {statusLabel(type, status)}
        </Chip>
      ))}
    </div>
  );
}
