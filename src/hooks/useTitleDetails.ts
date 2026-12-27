'use client';
import { useEffect, useState } from 'react';
import type { DetailsQuery, TitleDetails } from '@/types/details';

export interface TitleDetailsState {
  details: TitleDetails | null;
  loading: boolean;
  error: string | null;
  retry: () => void;
}

interface PendingRequest {
  promise: Promise<TitleDetails | null>;
  controller: AbortController;
  users: number;
}

const CACHE_TIME = 30 * 60 * 1000;
const cache = new Map<string, { details: TitleDetails | null; expires: number }>();
const pending = new Map<string, PendingRequest>();

/** La dirección identifica el título: no cambia aunque llegue otro objeto con los mismos datos. */
function detailsUrl(media: DetailsQuery) {
  const params = new URLSearchParams({ type: media.type, title: media.title.trim().slice(0, 200) });
  if (media.provider && media.externalId) {
    params.set('provider', media.provider);
    params.set('id', media.externalId);
  }
  if (media.releaseYear) params.set('year', String(media.releaseYear));
  if (media.author) params.set('author', media.author.slice(0, 100));
  return `/api/details?${params}`;
}

async function load(url: string, signal: AbortSignal): Promise<TitleDetails | null> {
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
  }).catch((error: unknown) => {
    throw new Error(
      error instanceof Error && error.name === 'TimeoutError'
        ? 'La ficha está tardando demasiado. Inténtalo de nuevo.'
        : 'No pudimos cargar la ficha. Revisa tu conexión e inténtalo de nuevo.',
    );
  });
  if (!response.ok)
    throw new Error(
      response.status === 429
        ? 'Has consultado muchos títulos seguidos. Espera un minuto.'
        : 'No pudimos cargar la ficha. Inténtalo de nuevo.',
    );
  const data = (await response.json().catch(() => null)) as {
    details?: TitleDetails | null;
  } | null;
  if (data?.details === undefined)
    throw new Error('El catálogo no está disponible temporalmente. Inténtalo de nuevo.');
  cache.set(url, { details: data.details, expires: Date.now() + CACHE_TIME });
  if (cache.size > 60) cache.delete(cache.keys().next().value!);
  return data.details;
}

/** Comparte la petición en curso; se cancela cuando ya no la espera nadie. */
function subscribe(url: string) {
  let request = pending.get(url);
  if (!request) {
    const controller = new AbortController();
    request = { controller, users: 0, promise: load(url, controller.signal) };
    pending.set(url, request);
  }
  const current = request;
  current.users += 1;
  return {
    promise: current.promise,
    release: () => {
      current.users -= 1;
      if (current.users > 0) return;
      if (pending.get(url) === current) pending.delete(url);
      current.controller.abort();
    },
  };
}

/** Ficha ampliada de un título; con `null` no pide nada. */
export function useTitleDetails(media: DetailsQuery | null): TitleDetailsState {
  const url = media ? detailsUrl(media) : null;
  const [attempt, setAttempt] = useState(0);
  const key = `${attempt}:${url}`;
  const [state, setState] = useState<{
    key: string;
    details?: TitleDetails | null;
    error?: string;
  }>({ key: '' });

  useEffect(() => {
    if (!url) return;
    let active = true;
    let release: (() => void) | undefined;
    const run = async () => {
      const cached = cache.get(url);
      if (cached && cached.expires > Date.now()) {
        setState({ key, details: cached.details });
        return;
      }
      const request = subscribe(url);
      release = request.release;
      try {
        const details = await request.promise;
        if (active) setState({ key, details });
      } catch (error) {
        if (active)
          setState({ key, error: error instanceof Error ? error.message : 'Error al cargar' });
      } finally {
        // Al desmontar ya se ha soltado.
        release?.();
        release = undefined;
      }
    };
    void run();
    return () => {
      active = false;
      release?.();
      release = undefined;
    };
  }, [url, key]);

  const current = url && state.key === key ? state : undefined;
  return {
    details: current?.details ?? null,
    loading: !!url && !current,
    error: current?.error ?? null,
    retry: () => {
      if (current?.error) setAttempt((value) => value + 1);
    },
  };
}
