'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Copy } from 'lucide-react';
import type { OAuthGrant } from '@supabase/supabase-js';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { createClient } from '@/lib/supabase/client';

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });

/** El servidor decide qué cuentas pueden conectar aplicaciones; el resto no ve la sección. */
export function ConnectedApps() {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/connected-apps')
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => active && setAvailable(data?.available === true))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return available ? <ConnectedAppsPanel /> : null;
}

/** Asistentes con acceso a la biblioteca, dentro de Ajustes. */
function ConnectedAppsPanel() {
  const [grants, setGrants] = useState<OAuthGrant[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);
  const address = `${window.location.origin}/mcp`;

  useEffect(() => {
    let active = true;
    createClient()
      .auth.oauth.listGrants()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setFailed(true);
        else setGrants(data);
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, []);

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(address);
      toast.success('Dirección copiada');
    } catch {
      toast.error('No se pudo copiar la dirección');
    }
  };

  const revoke = async ({ client }: OAuthGrant) => {
    setRevoking(client.id);
    try {
      const { error } = await createClient().auth.oauth.revokeGrant({ clientId: client.id });
      if (error) throw error;
      setGrants((current) => current?.filter((g) => g.client.id !== client.id) ?? null);
      toast.success(`${client.name || 'Aplicación'} ya no tiene acceso`);
    } catch {
      toast.error('No se pudo desconectar. Inténtalo de nuevo.');
    } finally {
      setRevoking(null);
    }
  };

  return (
    <section>
      <h3 className="kata-section-label text-[var(--text-secondary)] mb-2 sm:mb-4">
        Aplicaciones conectadas
      </h3>
      <div className="space-y-3">
        <p className="text-sm text-[var(--text-secondary)]">
          Conecta Claude o ChatGPT con tu biblioteca añadiendo esta dirección como conector.{' '}
          <Link
            href="/ayuda/conectar"
            className="text-[var(--kata-accent-text)] underline underline-offset-4"
          >
            Ver los pasos
          </Link>
        </p>
        <div className="kata-panel kata-panel--subtle flex items-center justify-between gap-3 p-3">
          <code className="min-w-0 break-all text-sm text-white">{address}</code>
          <Button variant="secondary" size="sm" onClick={copyAddress} className="shrink-0">
            <Copy aria-hidden="true" size={16} />
            Copiar
          </Button>
        </div>
        {failed ? (
          <p role="alert" className="text-sm text-[var(--text-secondary)]">
            No pudimos cargar tus conexiones. Cierra Ajustes y vuelve a abrirlos.
          </p>
        ) : !grants ? (
          <p className="text-sm text-[var(--text-tertiary)]">Cargando conexiones…</p>
        ) : grants.length === 0 ? (
          <p className="text-sm text-[var(--text-tertiary)]">
            Todavía no hay ninguna aplicación conectada.
          </p>
        ) : (
          <ul className="space-y-2">
            {grants.map((grant) => (
              <li
                key={grant.client.id}
                className="kata-panel kata-panel--subtle flex items-center justify-between gap-3 p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-white">
                    {grant.client.name || 'Aplicación sin nombre'}
                  </p>
                  <p className="text-xs text-[var(--text-tertiary)]">
                    Desde el {formatDate(grant.granted_at)}
                  </p>
                </div>
                <Button
                  variant="danger"
                  size="sm"
                  className="shrink-0"
                  onClick={() => revoke(grant)}
                  isLoading={revoking === grant.client.id}
                  disabled={!!revoking}
                >
                  Desconectar
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
