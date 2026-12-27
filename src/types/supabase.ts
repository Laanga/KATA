import type { MediaItem, MediaType, MediaStatus, MediaProvider, MediaProgress } from './media';

import type { Database, Json } from './database.generated';
export type { Database, Json } from './database.generated';

// Metadata flexible en JSONB
export interface MediaMetadata {
  author?: string;
  platform?: string;
  release_year?: number;
  genres?: string[];
  progress?: { current: number; total?: number; season?: number };
  [key: string]: Json | undefined;
}

const count = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;

/** Lo guardado lo escriben también copias importadas y asistentes: se descarta lo que no encaje. */
export function parseProgress(value: unknown): MediaProgress | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>;
  const current = count(raw.current);
  if (current === undefined) return undefined;
  const total = count(raw.total);
  const season = count(raw.season);
  return { current, ...(total ? { total } : {}), ...(season ? { season } : {}) };
}

/**
 * Terminado sin fecha («No me acuerdo») en una copia. Al importar, la base pone la de hoy si no
 * llega ninguna, y contaría como terminado este año; esta marca se lee siempre como «sin fecha».
 */
export const NO_FINISH_DATE = '1900-01-01T00:00:00.000Z';
const finishDate = (value: string | null) =>
  value && Date.parse(value) !== Date.parse(NO_FINISH_DATE) ? value : undefined;

// Helper function to convert database row to MediaItem
export const dbRowToMediaItem = (
  row: Database['public']['Tables']['media_items']['Row'],
): MediaItem => {
  const metadata = (
    row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
      ? row.metadata
      : {}
  ) as MediaMetadata;

  return {
    id: row.id,
    title: row.title,
    type: row.type as MediaType,
    coverUrl: row.cover_url || '',
    rating: row.rating,
    provider: (row.provider as MediaProvider | null) || undefined,
    externalId: row.external_id || undefined,
    completedAt: finishDate(row.completed_at),
    status: row.status as MediaStatus,
    author: metadata.author,
    platform: metadata.platform,
    releaseYear: metadata.release_year,
    genres: metadata.genres,
    progress: parseProgress(metadata.progress),
    review: row.review || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

// Helper function to convert MediaItem to database insert
export const mediaItemToDbInsert = (
  item: Omit<MediaItem, 'id' | 'createdAt' | 'updatedAt'>,
  userId: string,
): Database['public']['Tables']['media_items']['Insert'] => {
  const metadata: MediaMetadata = {};
  if (item.author) metadata.author = item.author;
  if (item.platform) metadata.platform = item.platform;
  if (item.releaseYear) metadata.release_year = item.releaseYear;
  if (item.genres) metadata.genres = item.genres;
  if (item.progress) metadata.progress = { ...item.progress };

  return {
    user_id: userId,
    type: item.type,
    title: item.title,
    cover_url: item.coverUrl || null,
    status: item.status,
    rating: item.rating,
    provider: item.provider || null,
    external_id: item.externalId || null,
    review: item.review || null,
    completed_at: item.completedAt || null,
    metadata,
  };
};

/** Campos que viven en la columna JSON y obligan a fusionar con lo que ya hay. */
export const touchesMetadata = (updates: Partial<MediaItem>) =>
  updates.author !== undefined ||
  updates.platform !== undefined ||
  updates.releaseYear !== undefined ||
  updates.genres !== undefined ||
  updates.progress !== undefined;

// Helper function to convert MediaItem updates to database update
export const mediaItemToDbUpdate = (
  updates: Partial<MediaItem>,
  currentMetadata?: MediaMetadata,
): Database['public']['Tables']['media_items']['Update'] => {
  const dbUpdate: Database['public']['Tables']['media_items']['Update'] = {};

  if (updates.title !== undefined) dbUpdate.title = updates.title;
  if (updates.type !== undefined) dbUpdate.type = updates.type;
  if (updates.coverUrl !== undefined) dbUpdate.cover_url = updates.coverUrl || null;
  if (updates.rating !== undefined) dbUpdate.rating = updates.rating;
  if (updates.status !== undefined) dbUpdate.status = updates.status;
  if (updates.review !== undefined) dbUpdate.review = updates.review || null;
  if (updates.completedAt !== undefined) dbUpdate.completed_at = updates.completedAt || null;

  if (touchesMetadata(updates)) {
    const newMetadata: MediaMetadata = { ...(currentMetadata || {}) };

    if (updates.author !== undefined) newMetadata.author = updates.author;
    if (updates.platform !== undefined) newMetadata.platform = updates.platform;
    if (updates.releaseYear !== undefined) newMetadata.release_year = updates.releaseYear;
    if (updates.genres !== undefined) newMetadata.genres = updates.genres;
    if (updates.progress === null) delete newMetadata.progress;
    else if (updates.progress !== undefined) newMetadata.progress = { ...updates.progress };

    dbUpdate.metadata = newMetadata;
  }

  return dbUpdate;
};

export type UserPreferences = {
  user_id: string;
  onboarding_status: 'pending' | 'in_progress' | 'completed' | 'skipped';
  onboarding_version: number;
  onboarding_step: number;
  preferred_type: MediaType | null;
  first_item_id: string | null;
  finished_at: string | null;
  updated_at: string;
};

export function parsePreferences(
  row: Database['public']['Tables']['user_preferences']['Row'],
): UserPreferences {
  if (!['pending', 'in_progress', 'completed', 'skipped'].includes(row.onboarding_status))
    throw new Error('Estado de bienvenida inválido');
  if (row.preferred_type && !['MOVIE', 'SERIES', 'BOOK', 'GAME'].includes(row.preferred_type))
    throw new Error('Categoría inválida');
  return {
    ...row,
    onboarding_status: row.onboarding_status as UserPreferences['onboarding_status'],
    preferred_type: row.preferred_type as MediaType | null,
  };
}
