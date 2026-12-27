'use client';
import { useEffect, useRef, useState } from 'react';
import type { MediaType } from '@/types/media';
import { interleaveResults, normalizeResponse, type MediaResult } from '@/lib/media/results';
const types: MediaType[] = ['BOOK', 'MOVIE', 'SERIES', 'GAME'];
const endpoints = { BOOK: 'books', MOVIE: 'movies', SERIES: 'series', GAME: 'games' };
const labels = { BOOK: 'Libros', MOVIE: 'Películas', SERIES: 'Series', GAME: 'Juegos' };
const NO_RESULTS: MediaResult[] = [];
const NO_ERRORS: string[] = [];
export function useMediaSearch(initialType: MediaType | 'ALL' = 'ALL') {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<MediaType | 'ALL'>(initialType);
  const [attempt, setAttempt] = useState(0);
  // La respuesta guarda a qué búsqueda pertenece: si no es la actual, sigue en curso.
  const [response, setResponse] = useState<{
    key: string;
    results: MediaResult[];
    errors: string[];
  } | null>(null);
  const query = searchQuery.trim();
  const searchKey = `${activeFilter}:${attempt}:${query}`;
  const cache = useRef(new Map<string, { items: MediaResult[]; expires: number }>());
  useEffect(() => {
    if (query.length < 2) return;
    let active = true;
    const controller = new AbortController();
    const timeout = setTimeout(async () => {
      const failed: string[] = [];
      const selected = activeFilter === 'ALL' ? types : [activeFilter];
      const found = await Promise.all(
        selected.map(async (type) => {
          const key = `${type}:${query.toLocaleLowerCase()}`;
          const cached = cache.current.get(key);
          if (cached && cached.expires > Date.now()) return cached.items;
          try {
            const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]);
            const res = await fetch(
              `/api/search/${endpoints[type]}?q=${encodeURIComponent(query)}`,
              { signal },
            );
            if (!res.ok)
              throw new Error(
                res.status === 429
                  ? 'Demasiadas búsquedas. Espera un minuto.'
                  : 'No disponible. Puedes reintentar.',
              );
            const items = normalizeResponse(await res.json(), type);
            cache.current.set(key, { items, expires: Date.now() + 300000 });
            if (cache.current.size > 50) cache.current.delete(cache.current.keys().next().value!);
            return items;
          } catch (error) {
            if (!controller.signal.aborted)
              failed.push(
                `${labels[type]}: ${error instanceof Error && error.name !== 'TimeoutError' ? error.message : 'La búsqueda tardó demasiado.'}`,
              );
            return [];
          }
        }),
      );
      if (active)
        setResponse({
          key: searchKey,
          results: interleaveResults(found, query),
          errors: failed,
        });
    }, 400);
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [query, activeFilter, searchKey]);
  const searchable = query.length >= 2;
  const current = searchable && response?.key === searchKey ? response : null;
  return {
    searchQuery,
    setSearchQuery,
    activeFilter,
    setActiveFilter,
    results: current?.results ?? NO_RESULTS,
    isSearching: searchable && !current,
    errors: current?.errors ?? NO_ERRORS,
    retry: () => setAttempt((n) => n + 1),
  };
}
