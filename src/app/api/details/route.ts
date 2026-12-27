import type { NextRequest } from 'next/server';
import { authorizeApi } from '@/lib/api/authorize';
import { fetchDetails, parseDetailsQuery } from '@/lib/api/details';

const headers = { 'Cache-Control': 'private, no-store' };

export async function GET(request: NextRequest) {
  const denied = await authorizeApi();
  if (denied) return denied;

  const query = parseDetailsQuery(request.nextUrl.searchParams);
  if (!query)
    return Response.json({ error: 'Faltan datos para buscar la ficha' }, { status: 400, headers });

  try {
    return Response.json({ details: await fetchDetails(query) }, { headers });
  } catch (error) {
    console.error('Details lookup failed:', error);
    return Response.json(
      { error: 'El catálogo no está disponible temporalmente' },
      { status: 502, headers },
    );
  }
}
