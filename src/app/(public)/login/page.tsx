import { AuthForm } from '@/components/auth/AuthForm';
import { AuthShell } from '@/components/auth/AuthShell';

export const dynamic = 'force-dynamic';

type Props = { searchParams: Promise<{ error?: string | string[] }> };

export default async function LoginPage({ searchParams }: Props) {
  // La vuelta de Google o de un enlace del correo deja aquí el fallo, en inglés y con detalles.
  const { error } = await searchParams;
  return (
    <AuthShell>
      {error && (
        <p role="alert" className="kata-notice kata-notice--error mb-6">
          No pudimos completar el inicio de sesión. Inténtalo de nuevo.
        </p>
      )}
      <AuthForm mode="login" />
    </AuthShell>
  );
}
