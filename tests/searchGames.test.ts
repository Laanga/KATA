// @vitest-environment node
import { expect, it, vi } from 'vitest';

const bodies: string[] = [];
vi.mock('@/lib/api/igdb', () => ({ getIGDBToken: async () => 'token' }));
vi.mock('@/lib/api/providerFetch', () => ({
  providerFetch: async (_: string, { body }: { body: string }) => {
    bodies.push(body);
    const strict = body.startsWith('search');
    return Response.json(
      strict
        ? [
            { id: 1, name: 'Dune' },
            { id: 2, name: 'Dune II' },
          ]
        : Array.from({ length: 20 }, (_, i) => ({ id: i + 2, name: `Dune ${i + 2}` })),
    );
  },
}));
const { searchGames } = await import('@/lib/api/catalog');

it('finds partial names and keeps the exact one among many', async () => {
  const games = (await (await searchGames('Dune')).json()) as { id: number }[];
  expect(bodies.some((body) => body.includes('name ~ *"Dune"*'))).toBe(true);
  expect(games).toHaveLength(20);
  expect(games.slice(0, 3).map((game) => game.id)).toEqual([1, 2, 3]);
});
