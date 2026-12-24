import { createClient } from '@/lib/supabase/server';
export async function authorizeApi(): Promise<Response | null> {
  try {
    const supabase = await createClient();
    // Verifica la firma del JWT en local; el RPC siguiente vuelve a validarlo en Supabase.
    const { data, error } = await supabase.auth.getClaims();
    if (error || !data)
      return Response.json({ error: 'Inicia sesión para buscar contenido' }, { status: 401 });
    const { data: allowed, error: limitError } = await supabase.rpc('consume_api_request');
    if (limitError)
      return Response.json(
        { error: 'El servicio no está disponible temporalmente' },
        { status: 503 },
      );
    if (!allowed)
      return Response.json(
        { error: 'Demasiadas solicitudes. Inténtalo en un minuto.' },
        { status: 429, headers: { 'Retry-After': '60' } },
      );
    return null;
  } catch {
    return Response.json(
      { error: 'El servicio no está disponible temporalmente' },
      { status: 503 },
    );
  }
}
