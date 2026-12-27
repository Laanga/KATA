import { Check, Star } from 'lucide-react';
import { MediaCover } from '@/components/media/MediaCover';
import { TYPE_COLORS, TYPE_LABELS } from '@/lib/utils/constants';
import type { MediaType } from '@/types/media';

const TMDB = 'https://image.tmdb.org/t/p/w342';
const IGDB = 'https://images.igdb.com/igdb/image/upload/t_cover_big';
const BOOKS = 'https://covers.openlibrary.org/b/id';

const TITLES: { title: string; type: MediaType; status: string; rating?: string; cover: string }[] =
  [
    {
      title: 'El viaje de Chihiro',
      type: 'MOVIE',
      status: 'Completado',
      rating: '5',
      cover: `${TMDB}/2RcxjDykOssx4SfqshewyI9vfSl.jpg`,
    },
    {
      title: 'Dune',
      type: 'BOOK',
      status: 'Leyendo',
      cover: `${BOOKS}/11481354-M.jpg`,
    },
    {
      title: 'Hades',
      type: 'GAME',
      status: 'Jugando',
      rating: '4,5',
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
      status: 'Completado',
      rating: '4,5',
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

/** Conversación de ejemplo con un asistente conectado. */
export function AssistantPreview() {
  return (
    <figure className="kata-panel p-4 sm:p-6">
      <figcaption className="mb-4 text-xs text-[var(--text-tertiary)]">
        Conversación de ejemplo
      </figcaption>
      <div className="space-y-3 text-sm leading-relaxed">
        <p className="ml-auto w-fit max-w-[85%] rounded-[var(--kata-radius-card)] bg-white/10 px-4 py-3">
          <span className="sr-only">Tú: </span>¿Qué veo esta noche? Algo corto y raro.
        </p>
        <p className="max-w-[92%] py-1 text-[var(--text-secondary)]">
          <span className="sr-only">Asistente: </span>
          En tu Kata le has puesto un 5 a <strong className="text-white">Separación</strong> y un
          4,5 a <strong className="text-white">Parásitos</strong>. Prueba{' '}
          <strong className="text-white">Coherence</strong>: ocho amigos, una cena y un cometa. Dura
          menos de hora y media.
        </p>
        <p className="ml-auto w-fit max-w-[85%] rounded-[var(--kata-radius-card)] bg-white/10 px-4 py-3">
          <span className="sr-only">Tú: </span>Guárdamela.
        </p>
        <div className="kata-panel kata-panel--subtle flex items-center gap-3 p-3">
          <MediaCover
            src={`${TMDB}/yZP8tg2yX0RGqFwknfCYWuy6bpp.jpg`}
            alt=""
            width={40}
            height={60}
            className="h-15 w-10 shrink-0 rounded object-cover"
          />
          <div className="min-w-0 flex-1">
            <p className="font-medium">Coherence</p>
            <p className="text-xs text-[var(--text-secondary)]">Película · Quiero ver</p>
          </div>
          <span className="flex items-center gap-1.5 text-xs text-[var(--kata-accent-text)]">
            <Check size={16} aria-hidden="true" />
            Guardada
          </span>
        </div>
      </div>
    </figure>
  );
}
