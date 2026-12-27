import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { AuthShell } from '@/components/auth/AuthShell';
import { ConsentForm } from '@/components/auth/ConsentForm';
import { ButtonLink } from '@/components/ui/Button';
import { isAuthorizationId, mcpAllowed, mcpEnabled } from '@/lib/mcp/config';
import { isSafeReturnUrl } from '@/lib/mcp/returnUrl';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Conectar una aplicación',
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ authorization_id?: string | string[] }> };

export default async function ConsentPage({ searchParams }: Props) {
  // Antes que el interruptor: así la página nunca se genera al compilar con el valor de entonces.
  const { authorization_id: id } = await searchParams;
  if (!mcpEnabled()) notFound();
  if (!isAuthorizationId(id)) return <ConnectionExpired />;

  const supabase = await createClient();
  const { data: session } = await supabase.auth.getClaims();
  if (!session || !mcpAllowed(session.claims.sub)) notFound();
  const { data, error } = await supabase.auth.oauth.getAuthorizationDetails(id);
  if (error || !data) return <ConnectionExpired />;

  // Ya se dio permiso a esta aplicación: Supabase devuelve directamente la vuelta.
  if (!('authorization_id' in data)) {
    if (!isSafeReturnUrl(data.redirect_url)) return <ConnectionExpired />;
    redirect(data.redirect_url);
  }

  if (!isSafeReturnUrl(data.redirect_uri)) return <ConnectionExpired />;
  return (
    <AuthShell showBack={false}>
      <ConsentForm
        authorizationId={data.authorization_id}
        clientName={data.client.name}
        returnUrl={data.redirect_uri}
        email={data.user.email}
      />
    </AuthShell>
  );
}

function ConnectionExpired() {
  return (
    <AuthShell showBack={false}>
      <div className="space-y-6 text-center">
        <h1 className="kata-title-section">La conexión ha caducado</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Vuelve a la aplicación desde la que querías conectar Kata y empieza de nuevo. Aquí no se
          ha dado ningún permiso.
        </p>
        <ButtonLink href="/home" variant="secondary" size="lg" className="w-full">
          Ir a Kata
        </ButtonLink>
      </div>
    </AuthShell>
  );
}
