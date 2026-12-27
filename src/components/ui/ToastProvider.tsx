'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Toaster } from 'react-hot-toast';
import { hasOpenDialog, mountToastHost, onDialogsChange } from './toastHost';

export function ToastProvider() {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const inDialog = useSyncExternalStore(onDialogsChange, hasOpenDialog, () => false);
  useEffect(() => {
    const { element, remove } = mountToastHost();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el contenedor solo existe en el navegador
    setHost(element);
    return remove;
  }, []);
  if (!host) return null;
  return createPortal(
    <Toaster
      // Las acciones de los diálogos están abajo: allí el aviso va arriba para no taparlas
      position={inDialog ? 'top-center' : 'bottom-right'}
      containerStyle={{
        zIndex: 10000,
        bottom: '80px',
      }}
      toastOptions={{
        duration: 3000,
        style: {
          background: 'var(--kata-surface-raised)',
          color: 'var(--text-primary)',
          border: '1px solid var(--kata-border)',
          borderRadius: 'var(--kata-radius-control)',
          padding: 'var(--kata-space-4)',
          boxShadow: 'var(--kata-shadow-raised)',
        },
        success: {
          iconTheme: {
            primary: 'var(--accent-success)',
            secondary: 'var(--bg-secondary)',
          },
        },
        error: {
          duration: 5000,
          iconTheme: {
            primary: 'var(--kata-danger)',
            secondary: 'var(--bg-secondary)',
          },
        },
      }}
    />,
    host,
  );
}
