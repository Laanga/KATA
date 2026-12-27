import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { MediaCover } from '@/components/media/MediaCover';
import { TMDB } from './covers';

const B = ({ children }: { children: ReactNode }) => (
  <strong className="font-semibold text-white">{children}</strong>
);

const TURNS: { ask: string; answer: ReactNode; cover: string; title: string; done?: string }[] = [
  {
    ask: '¿Qué veo esta noche? Mira mis notas en Kata.',
    answer: (
      <>
        Esta noche ponte <B>Ex Machina</B>: le diste un 5 a <B>La llegada</B>, y va justo en esa
        línea de ciencia ficción pausada e inquietante.
      </>
    ),
    title: 'Ex Machina',
    cover: `${TMDB}/mQohkAkV1m7yT43UnYkgvmyKUoa.jpg`,
  },
  {
    ask: 'Acabo de ver el episodio 6 de The Bear, apúntamelo.',
    answer: (
      <>
        Apuntado: vas por el <B>episodio 6 de 10</B> de la segunda temporada de The Bear.
      </>
    ),
    title: 'The Bear',
    cover: `${TMDB}/gQydLmgBPe0it7kKAIkIUjU4vCc.jpg`,
    done: 'Progreso actualizado',
  },
  {
    ask: 'Búscame una película que no tenga y que me vaya a encantar. Guárdamela.',
    answer: (
      <>
        Te he guardado en pendientes <B>Hijos de los hombres</B>, de Alfonso Cuarón: con la tensión
        de Mad Max y el poso de Blade Runner 2049.
      </>
    ),
    title: 'Hijos de los hombres',
    cover: `${TMDB}/jxVLES5eTLuJgeYs0ywCLZbbQW1.jpg`,
    done: 'Guardada en tu biblioteca',
  },
];

/** Conversación real con un asistente conectado, recortada. */
export function AssistantChat() {
  return (
    <figure className="kata-panel kata-panel--raised p-4 sm:p-7">
      <div className="space-y-8 leading-relaxed">
        {TURNS.map(({ ask, answer, cover, title, done }) => (
          <div key={title} className="space-y-4">
            <p className="ml-auto w-fit max-w-[88%] rounded-[var(--kata-radius-card)] bg-white/10 px-4 py-3">
              <span className="sr-only">Tú: </span>
              {ask}
            </p>
            <div className="flex items-start gap-4 sm:gap-5">
              <MediaCover
                src={cover}
                alt=""
                width={96}
                height={144}
                className="h-30 w-20 shrink-0 rounded-[var(--kata-radius-control)] object-cover sm:h-36 sm:w-24"
              />
              <div className="min-w-0 flex-1 text-[var(--text-secondary)]">
                <p>
                  <span className="sr-only">Asistente: </span>
                  {answer}
                </p>
                {done && (
                  <p className="mt-3 flex items-center gap-1.5 text-sm text-[var(--kata-accent-text)]">
                    <Check size={16} aria-hidden="true" />
                    {done}
                  </p>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      <figcaption className="mt-7 text-xs text-[var(--text-tertiary)]">
        Conversación real con Claude, recortada.
      </figcaption>
    </figure>
  );
}
