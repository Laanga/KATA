'use client';
import { TextInput } from '@/components/ui/Field';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { User, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { authErrorMessage } from '@/lib/utils/authErrors';
import toast from 'react-hot-toast';
import { isValidUsername } from '@/lib/utils/validation';

export const dynamic = 'force-dynamic';

export default function ChooseUsernamePage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [isInvalid, setIsInvalid] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isChecking, setIsChecking] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    const checkUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace('/login');
        return;
      }

      // Si ya tiene username, redirigir al dashboard
      if (user.user_metadata?.username) {
        router.replace('/home');
        router.refresh();
        return;
      }

      setIsChecking(false);
    };

    checkUser();
  }, [supabase.auth, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validar username
    if (!isValidUsername(username)) {
      setIsInvalid(true);
      return;
    }

    setIsLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({
        data: {
          username: username.trim(),
        },
      });

      if (error) throw error;

      toast.success('¡Nombre de usuario guardado!');
      router.replace('/home');
      router.refresh();
    } catch (error) {
      console.error('Error al guardar username:', error);
      toast.error(authErrorMessage(error, 'No pudimos guardar el nombre. Inténtalo de nuevo.'));
    } finally {
      setIsLoading(false);
    }
  };

  if (isChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-primary)]">
        <div className="text-center">
          <Loader2 size={32} className="animate-spin text-[var(--accent-primary)] mx-auto mb-4" />
          <p className="text-[var(--text-secondary)]">Cargando...</p>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen relative overflow-hidden flex items-center justify-center p-4">
      {/* Background effects */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl animate-pulse" />
        <div
          className="absolute bottom-0 right-1/4 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl animate-pulse"
          style={{ animationDelay: '1s' }}
        />
      </div>

      <div className="relative z-10 w-full max-w-md">
        <div className="kata-panel p-8">
          {/* Icon */}
          <div className="flex justify-center mb-6">
            <div className="rounded-full bg-emerald-500/10 p-4">
              <User size={48} className="text-emerald-400" />
            </div>
          </div>

          {/* Title */}
          <h1 className="kata-title-page text-center mb-2">Elige tu nombre de usuario</h1>

          <p className="text-center text-[var(--text-secondary)] mb-6">
            Es lo último. Después entras en tu biblioteca.
          </p>

          {/* Form */}
          {/* Los errores los explica Kata, no el navegador en su idioma */}
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="username" className="kata-label">
                Nombre de usuario
              </label>
              <TextInput
                id="username"
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setIsInvalid(false);
                }}
                aria-invalid={isInvalid || undefined}
                aria-describedby="username-help"
                // No es un acceso: sin esto, los gestores de contraseñas tapan el campo al abrirse
                autoComplete="off"
                data-bwignore="true"
                data-1p-ignore="true"
                data-lpignore="true"
                className="w-full"
                maxLength={30}
                autoFocus
              />
              <p
                id="username-help"
                role={isInvalid ? 'alert' : undefined}
                className={
                  isInvalid
                    ? 'mt-2 text-sm text-red-300'
                    : 'mt-2 text-xs text-[var(--text-tertiary)]'
                }
              >
                {isInvalid && 'Ese nombre no vale. '}
                Entre 3 y 30 caracteres: letras sin tilde, números, guiones y guiones bajos.
              </p>
            </div>

            <Button
              type="submit"
              variant="primary"
              disabled={isLoading || !username.trim()}
              className="w-full flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Guardando...
                </>
              ) : (
                'Continuar'
              )}
            </Button>
          </form>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-[var(--text-tertiary)] mt-6">
          Solo lo ves tú, en tu perfil.
        </p>
      </div>
    </main>
  );
}
