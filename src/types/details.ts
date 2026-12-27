import type { MediaItem, MediaProvider, MediaType } from './media';

/** Lo mínimo para pedir una ficha: sirve un título guardado o un resultado de búsqueda. */
export type DetailsQuery = Pick<MediaItem, 'title' | 'type'> &
  Partial<Pick<MediaItem, 'provider' | 'externalId' | 'coverUrl' | 'releaseYear' | 'author'>>;

export interface WatchOption {
  name: string;
  logoUrl?: string;
}

/** Ficha ampliada. Se consulta al abrirla y no se guarda en la biblioteca. */
export interface TitleDetails {
  type: MediaType;
  provider: MediaProvider;
  externalId: string;
  title: string;
  /** `title`: el título guardado no tenía identificador y se ha buscado por su nombre. */
  matchedBy: 'id' | 'title';
  coverUrl?: string;
  releaseYear?: number;
  author?: string;
  genres: string[];
  synopsis?: string;
  synopsisLanguage?: 'es' | 'en';
  /** Libros */
  pages?: number;
  /** Películas */
  runtimeMinutes?: number;
  /** Series */
  episodeMinutes?: number;
  seasons?: { number: number; episodes: number }[];
  /** Juegos: horas medias hasta terminar */
  hours?: { main?: number; extras?: number; complete?: number };
  platforms?: string[];
  /** Películas y series, en España. Datos de JustWatch a través de TMDB. */
  watch?: { link?: string; subscription: WatchOption[]; rent: WatchOption[]; buy: WatchOption[] };
}
