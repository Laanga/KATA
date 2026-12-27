'use client';
import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { ButtonLink, IconButton } from '@/components/ui/Button';
import { Panel } from '@/components/ui/Panel';

const DISMISSED_KEY = 'kata:assistant-notice-dismissed';

function readDismissed() {
  try {
    return localStorage.getItem(DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

/** Presenta la conexión con asistentes una sola vez: al cerrarlo no vuelve en este dispositivo. */
export function AssistantNotice() {
  const [dismissed, setDismissed] = useState(readDismissed);
  if (dismissed) return null;
  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      /* Sin almacenamiento local volverá a salir en la próxima visita. */
    }
  };
  return (
    <Panel
      tone="accent"
      className="relative flex flex-col gap-4 p-5 pr-14 sm:flex-row sm:items-center"
    >
      <Sparkles
        size={24}
        aria-hidden="true"
        className="hidden shrink-0 text-[var(--kata-accent-text)] sm:block"
      />
      <div className="min-w-0 flex-1">
        <h2 className="kata-title-dialog">Usa tu Kata desde Claude o ChatGPT</h2>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Pregúntale qué ver esta noche según tus notas o pídele que te guarde un título.
        </p>
      </div>
      <ButtonLink
        href="/ayuda/conectar"
        variant="secondary"
        size="sm"
        className="self-start sm:self-center"
      >
        Ver cómo
      </ButtonLink>
      <IconButton label="Cerrar aviso" onClick={dismiss} className="absolute right-2 top-2">
        <X size={18} aria-hidden="true" />
      </IconButton>
    </Panel>
  );
}
