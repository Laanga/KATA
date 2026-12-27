'use client';

import { useEffect, useRef, useState } from 'react';

const STEP = 60;

/**
 * Muestra una lista larga por tramos: añade más al acercarse al final. Con cientos de títulos,
 * pintarlos todos hacía lento escribir en el buscador. `resetKey` vuelve al primer tramo.
 */
export function useIncrementalList<T>(items: T[], resetKey: string) {
  const [state, setState] = useState({ key: resetKey, limit: STEP });
  const sentinelRef = useRef<HTMLDivElement>(null);
  const limit = state.key === resetKey ? state.limit : STEP;
  const hasMore = items.length > limit;

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!hasMore || !sentinel) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setState({ key: resetKey, limit: limit + STEP });
      },
      { rootMargin: '1200px' },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, limit, resetKey]);

  return { visible: items.slice(0, limit), hasMore, sentinelRef };
}
