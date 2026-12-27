'use client';
import { useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { UserX } from 'lucide-react';
import toast from 'react-hot-toast';
import { ActionButton, Button } from '@/components/ui/Button';
import { TextInput } from '@/components/ui/Field';
import { createClient } from '@/lib/supabase/client';

export function DeleteAccount({ username }: { username: string }) {
  const id = useId();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const remove = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || typed.trim() !== username) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error);
      }
      // La cuenta ya no existe: solo queda olvidar la sesión de este navegador.
      await createClient()
        .auth.signOut({ scope: 'local' })
        .catch(() => {});
      toast.success('Tu cuenta y tus datos se han eliminado');
      router.replace('/');
      router.refresh();
    } catch (e) {
      setError((e instanceof Error && e.message) || 'No pudimos eliminar tu cuenta.');
      setBusy(false);
    }
  };

  if (!open)
    return (
      <ActionButton variant="danger" onClick={() => setOpen(true)}>
        <UserX size={18} aria-hidden="true" className="shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">Eliminar cuenta</span>
          <span className="block text-sm opacity-70">Borra tu cuenta y todos tus datos</span>
        </span>
      </ActionButton>
    );

  return (
    <form onSubmit={remove} className="kata-notice kata-notice--error space-y-3">
      <p>
        Se borrarán para siempre tu biblioteca, tus colecciones, tus reseñas y tu foto. Si quieres
        conservar una copia, expórtala antes en Gestión de datos.
      </p>
      <div>
        <label htmlFor={id} className="kata-label">
          Escribe <strong className="text-white">{username}</strong> para confirmar
        </label>
        <TextInput
          id={id}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          disabled={busy}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
      </div>
      {error && (
        <p id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="ghost"
          disabled={busy}
          onClick={() => {
            setOpen(false);
            setTyped('');
            setError('');
          }}
        >
          Cancelar
        </Button>
        <Button
          type="submit"
          variant="danger"
          isLoading={busy}
          disabled={typed.trim() !== username}
        >
          Eliminar mi cuenta
        </Button>
      </div>
    </form>
  );
}
