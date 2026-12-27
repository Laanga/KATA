'use client';
import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { describeReturn, isSafeReturnUrl } from '@/lib/mcp/returnUrl';
import { createClient } from '@/lib/supabase/client';

const CAN = [
  'Ver tu biblioteca, con tus notas, reseñas y colecciones',
  'Añadir títulos y cambiar su estado, nota o reseña',
  'Crear colecciones y organizar títulos en ellas',
  'Ver tu nombre de usuario y tu correo',
];
const CANNOT = ['Borrar títulos o colecciones', 'Cambiar tu cuenta o tu contraseña'];

export function ConsentForm({
  authorizationId,
  clientName,
  returnUrl,
  email,
}: {
  authorizationId: string;
  clientName: string;
  returnUrl: string;
  email: string;
}) {
  const [pending, setPending] = useState<'approve' | 'deny' | null>(null);
  const [error, setError] = useState(false);
  const name = clientName?.trim().slice(0, 80) || 'Una aplicación';
  const destination = describeReturn(returnUrl);

  // En móvil, el saludo que deja el inicio de sesión taparía el botón de permitir.
  useEffect(() => toast.remove(), []);

  const decide = async (decision: 'approve' | 'deny') => {
    setPending(decision);
    setError(false);
    try {
      const { oauth } = createClient().auth;
      const options = { skipBrowserRedirect: true };
      const { data, error: failure } =
        decision === 'approve'
          ? await oauth.approveAuthorization(authorizationId, options)
          : await oauth.denyAuthorization(authorizationId, options);
      if (failure || !data || !isSafeReturnUrl(data.redirect_url)) throw failure ?? new Error();
      window.location.assign(data.redirect_url);
    } catch {
      setError(true);
      setPending(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h1 className="kata-title-section break-words">¿Conectar {name} con tu Kata?</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)] break-words">
          Cuenta: {email}
          <br />
          Al terminar volverás a <strong className="text-white">{destination.label}</strong>
        </p>
      </div>

      <div className="space-y-4 text-sm">
        <PermissionList title="Podrá" items={CAN} allowed />
        <PermissionList title="No podrá" items={CANNOT} />
      </div>

      {!destination.known && (
        <p className="kata-notice kata-notice--warning text-sm">
          Continúa solo si acabas de iniciar tú esta conexión. El nombre lo elige la aplicación y
          Kata no puede comprobarlo.
        </p>
      )}
      {error && (
        <p role="alert" className="kata-notice kata-notice--error text-sm">
          No se pudo completar. Vuelve a la aplicación y empieza la conexión de nuevo.
        </p>
      )}

      <div className="space-y-3">
        <Button
          size="lg"
          className="w-full"
          onClick={() => decide('approve')}
          isLoading={pending === 'approve'}
          disabled={!!pending}
        >
          Permitir
        </Button>
        <Button
          size="lg"
          variant="secondary"
          className="w-full"
          onClick={() => decide('deny')}
          isLoading={pending === 'deny'}
          disabled={!!pending}
        >
          Cancelar
        </Button>
      </div>
      <p className="text-center text-xs text-[var(--text-tertiary)]">
        Puedes desconectarla cuando quieras en Perfil → Ajustes.
      </p>
    </div>
  );
}

function PermissionList({
  title,
  items,
  allowed = false,
}: {
  title: string;
  items: string[];
  allowed?: boolean;
}) {
  const Icon = allowed ? Check : X;
  return (
    <div>
      <h2 className="kata-label">{title}</h2>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2 text-[var(--text-secondary)]">
            <Icon
              aria-hidden="true"
              size={16}
              className={`mt-0.5 shrink-0 ${allowed ? 'text-emerald-400' : 'text-[var(--text-tertiary)]'}`}
            />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
