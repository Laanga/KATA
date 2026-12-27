import { Search } from 'lucide-react';
import { MediaCover } from '@/components/media/MediaCover';
import { TYPE_COLORS, TYPE_LABELS } from '@/lib/utils/constants';
import type { MediaType } from '@/types/media';
import { IGDB, OPEN_LIBRARY, TMDB } from './covers';

const RESULTS: { type: MediaType; title: string; year: number; cover: string }[] = [
  { type: 'BOOK', title: 'Dune', year: 1965, cover: `${OPEN_LIBRARY}/11481354-L.jpg` },
  { type: 'MOVIE', title: 'Dune', year: 2021, cover: `${TMDB}/v1UxeZJhhAK3Ual6IU4qU73t1hA.jpg` },
  {
    type: 'SERIES',
    title: 'Dune: La profecía',
    year: 2024,
    cover: `${TMDB}/kwWQHEBTL2TrUFcINqgLjSJdqIQ.jpg`,
  },
  { type: 'GAME', title: 'Dune: Awakening', year: 2025, cover: `${IGDB}/cobf3a.jpg` },
];

/** Una búsqueda y sus cuatro formatos. Al bajar, las portadas se abren como una mano de cartas. */
export function SearchFan() {
  return (
    <figure>
      <figcaption className="sr-only">
        Ejemplo: buscar «Dune» encuentra el libro, la película, la serie y el juego.
      </figcaption>
      <div
        aria-hidden="true"
        className="kata-panel mx-auto flex max-w-md items-center gap-3 px-5 py-4"
      >
        <Search size={20} className="shrink-0 text-[var(--text-tertiary)]" />
        <span className="text-lg font-medium">
          Dune
          <span className="kata-landing-caret" />
        </span>
      </div>
      <ul className="kata-fan mx-auto mt-12 max-w-5xl sm:mt-16">
        {RESULTS.map(({ type, title, year, cover }) => (
          <li key={type}>
            <div className="kata-media-surface relative aspect-[2/3] overflow-hidden">
              <MediaCover
                src={cover}
                alt=""
                fill
                sizes="(max-width: 640px) 38vw, 250px"
                className="object-cover"
              />
            </div>
            <p className="mt-4 flex items-center gap-2 text-sm font-semibold sm:text-base">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: TYPE_COLORS[type] }}
              />
              {TYPE_LABELS[type]}
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)] sm:text-sm">
              {title}, {year}
            </p>
          </li>
        ))}
      </ul>
    </figure>
  );
}
