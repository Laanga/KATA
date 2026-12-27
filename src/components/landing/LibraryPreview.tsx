import { Star } from 'lucide-react';
import { MediaCover } from '@/components/media/MediaCover';
import { TYPE_COLORS, TYPE_LABELS } from '@/lib/utils/constants';
import type { MediaType } from '@/types/media';
import { IGDB, OPEN_LIBRARY, TMDB } from './covers';

const TITLES: { title: string; type: MediaType; status: string; rating?: string; cover: string }[] =
  [
    {
      title: 'El viaje de Chihiro',
      type: 'MOVIE',
      status: 'Vista',
      rating: '5',
      cover: `${TMDB}/2RcxjDykOssx4SfqshewyI9vfSl.jpg`,
    },
    {
      title: 'Dune',
      type: 'BOOK',
      status: 'Leyendo',
      cover: `${OPEN_LIBRARY}/11481354-M.jpg`,
    },
    {
      title: 'Hades',
      type: 'GAME',
      status: 'Jugando',
      rating: '4',
      cover: `${IGDB}/cob9kr.jpg`,
    },
    {
      title: 'Separación',
      type: 'SERIES',
      status: 'Viendo',
      rating: '5',
      cover: `${TMDB}/wrZjYKxObEaWZmjB7scQMYo40o8.jpg`,
    },
    {
      title: 'Parásitos',
      type: 'MOVIE',
      status: 'Vista',
      rating: '4',
      cover: `${TMDB}/4N55tgxDW0RRATyrZHbx0q9HUKv.jpg`,
    },
    {
      title: 'Celeste',
      type: 'GAME',
      status: 'Quiero jugar',
      cover: `${IGDB}/cob9dh.jpg`,
    },
  ];

/** Biblioteca de ejemplo con el mismo aspecto que la de dentro. */
export function LibraryPreview() {
  return (
    <figure className="kata-panel p-4 sm:p-6">
      <figcaption className="mb-4 flex items-baseline justify-between gap-4">
        <span className="kata-title-dialog">Tu biblioteca</span>
        <span className="text-xs text-[var(--text-tertiary)]">Ejemplo</span>
      </figcaption>
      <ul className="grid grid-cols-3 gap-2.5 sm:gap-4">
        {TITLES.map((item, index) => (
          <li
            key={item.title}
            className="kata-media-surface relative aspect-[2/3] overflow-hidden rounded-[var(--kata-radius-control)]"
          >
            <MediaCover
              src={item.cover}
              alt=""
              fill
              sizes="(max-width: 1024px) 30vw, 180px"
              className="object-cover"
              priority={index < 3}
            />
            <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/95 via-black/30 to-transparent p-2 sm:p-3">
              <p className="line-clamp-2 text-xs font-semibold leading-snug sm:text-sm">
                {item.title}
              </p>
              <p className="mt-1 flex items-center justify-between gap-1 text-[11px] text-[var(--text-secondary)]">
                <span className="truncate">{item.status}</span>
                {item.rating && (
                  <span className="flex shrink-0 items-center gap-0.5 text-[var(--accent-warning)]">
                    <Star size={11} fill="currentColor" aria-hidden="true" />
                    <span className="sr-only">Nota: </span>
                    {item.rating}
                  </span>
                )}
              </p>
            </div>
            <span
              className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full ring-2 ring-black/40"
              style={{ backgroundColor: TYPE_COLORS[item.type] }}
            >
              <span className="sr-only">{TYPE_LABELS[item.type]}</span>
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
