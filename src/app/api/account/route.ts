import { createAdminClient, type AdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

const fail = (error: string, status: number) => Response.json({ error }, { status });

/** Avatares de la cuenta: los actuales van en una carpeta con su id; los antiguos, con prefijo. */
async function removeAvatars(admin: AdminClient, userId: string) {
  const bucket = admin.storage.from('avatars');
  const [own, legacy] = await Promise.all([
    bucket.list(userId, { limit: 1000 }),
    bucket.list('avatars', { limit: 1000, search: `${userId}-` }),
  ]);
  if (own.error || legacy.error) throw own.error ?? legacy.error;
  const paths = [
    ...own.data.map((file) => `${userId}/${file.name}`),
    ...legacy.data
      .filter((file) => file.name.startsWith(`${userId}-`))
      .map((file) => `avatars/${file.name}`),
  ];
  if (!paths.length) return;
  const { error } = await bucket.remove(paths);
  if (error) throw error;
}

/**
 * Elimina la cuenta y todo lo suyo: la biblioteca, las preferencias y las conexiones se borran en
 * cascada al desaparecer el usuario. Exige escribir el nombre de usuario.
 */
export async function DELETE(request: Request) {
  try {
    const supabase = await createClient();
    const [{ data: session }, { data: account }] = await Promise.all([
      supabase.auth.getClaims(),
      supabase.auth.getUser(),
    ]);
    const user = account.user;
    if (!session || !user) return fail('Inicia sesión para eliminar tu cuenta.', 401);
    // El token de una aplicación conectada no puede eliminar la cuenta, venga como venga.
    if (session.claims.client_id || session.claims.sub !== user.id)
      return fail('Esta operación solo se puede hacer desde Kata.', 403);

    const body: { username?: unknown } | null = await request.json().catch(() => null);
    const username = user.user_metadata?.username;
    if (!username || body?.username !== username)
      return fail('El nombre de usuario no coincide.', 400);

    const admin = createAdminClient();
    await removeAvatars(admin, user.id);
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw error;
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error('[Cuenta] No se pudo eliminar:', error);
    return fail('No pudimos eliminar tu cuenta. Inténtalo de nuevo en unos minutos.', 503);
  }
}
