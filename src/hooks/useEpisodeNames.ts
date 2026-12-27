'use client';
import { useEffect, useState } from 'react';

const cache = new Map<string, string[]>();

/**
 * Nombres de los episodios de una temporada, en orden. Son un extra: mientras llegan, o si fallan,
 * se devuelve una lista vacía y la temporada se puede marcar igual.
 */
export function useEpisodeNames(showId: string | undefined, season: number): string[] {
  const url = showId ? `/api/details/season?id=${showId}&season=${season}` : null;
  const [loaded, setLoaded] = useState<{ url: string; names: string[] } | null>(null);
  const known = url ? cache.get(url) : undefined;

  useEffect(() => {
    if (!url || cache.has(url)) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(url, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
        });
        if (!response.ok) return;
        const { episodes } = (await response.json()) as { episodes: string[] };
        cache.set(url, episodes);
        if (cache.size > 60) cache.delete(cache.keys().next().value!);
        setLoaded({ url, names: episodes });
      } catch {
        /* Se queda con los números. */
      }
    })();
    return () => controller.abort();
  }, [url]);

  return known ?? (loaded && loaded.url === url ? loaded.names : []);
}
