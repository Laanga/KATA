import type { NextRequest } from 'next/server';
import { authorizeApi } from '@/lib/api/authorize';
import { fetchEpisodeNames } from '@/lib/api/details';

const headers = { 'Cache-Control': 'private, no-store' };

export async function GET(request: NextRequest) {
  const denied = await authorizeApi();
  if (denied) return denied;

  const id = request.nextUrl.searchParams.get('id') ?? '';
  const season = request.nextUrl.searchParams.get('season') ?? '';
  if (!/^[1-9]\d{0,8}$/.test(id) || !/^[1-9]\d{0,3}$/.test(season))
    return Response.json(
      { error: 'Faltan datos para buscar la temporada' },
      { status: 400, headers },
    );

  try {
    return Response.json({ episodes: await fetchEpisodeNames(id, season) }, { headers });
  } catch (error) {
    console.error('Season lookup failed:', error);
    return Response.json(
      { error: 'El catálogo no está disponible temporalmente' },
      { status: 502, headers },
    );
  }
}
