'use client';
import { useState } from 'react';
import { MediaCover } from '@/components/media/MediaCover';
import { MediaButton } from '@/components/ui/Button';
import { TYPE_LABELS } from '@/lib/utils/constants';
import type { MediaType } from '@/types/media';
import { GOOGLE_BOOKS, IGDB, TMDB } from './covers';

const LOGOS = 'https://image.tmdb.org/t/p/w92';
interface Example {
  type: MediaType;
  title: string;
  by: string;
  cover: string;
  /** Lo que más pesa al decidir: cuánto te va a llevar. */
  length: string;
  more?: string;
  synopsis?: string;
  watch?: { label: string; options: { name: string; logo: string }[] };
  platforms?: string;
}

// Datos de los catálogos tal y como los enseña la ficha, consultados en diciembre de 2026.
const EXAMPLES: Example[] = [
  {
    type: 'MOVIE',
    title: 'Ex Machina',
    by: 'Película, 2015',
    cover: `${TMDB}/mQohkAkV1m7yT43UnYkgvmyKUoa.jpg`,
    length: '1 h 48 min',
    synopsis:
      'Nathan, un programador multimillonario con fama de ermitaño, selecciona a Caleb, un joven empleado de su empresa, para que pase una semana con él en un lugar remoto en las montañas con el objetivo de realizar un test en el que está involucrada su última creación.',
    watch: {
      label: 'Alquiler y compra',
      options: [
        { name: 'Apple TV Store', logo: '/r2TvTKOnkn3zNco2GsmR1IcvUdK.png' },
        { name: 'Rakuten TV', logo: '/t0q9c8oABop8dkiTlDUI75hEsVq.png' },
        { name: 'Amazon Video', logo: '/yWBzCH5EICpJ10dOl5iyg6uEthy.png' },
      ],
    },
  },
  {
    type: 'SERIES',
    title: 'Separación',
    by: 'Serie, 2022',
    cover: `${TMDB}/wrZjYKxObEaWZmjB7scQMYo40o8.jpg`,
    length: '19 episodios',
    more: 'En 2 temporadas',
    synopsis:
      'Mark Scout dirige un equipo en Lumon Industries cuyos empleados se han sometido a un procedimiento quirúrgico que separa sus recuerdos entre trabajo y vida personal.',
    watch: {
      label: 'Suscripción',
      options: [{ name: 'Apple TV', logo: '/aeDW7YrusPzEnc2KJIptzfdxR4F.png' }],
    },
  },
  {
    type: 'BOOK',
    title: 'Proyecto Hail Mary',
    by: 'Libro de Andy Weir',
    cover: `${GOOGLE_BOOKS}TunBEQAAQBAJ`,
    length: '544 páginas',
    synopsis:
      'Ryland Grace es el único superviviente en una misión desesperada. Es la última oportunidad y, si fracasa, la humanidad y la Tierra misma perecerán. Claro que, de momento, él no lo sabe.',
  },
  {
    type: 'GAME',
    title: 'Hollow Knight',
    by: 'Juego, 2017',
    cover: `${IGDB}/cobfzp.jpg`,
    length: '16 horas',
    more: 'La historia. Unas 37 con extras y 71 al completo',
    platforms:
      'PC, Mac, Linux, Nintendo Switch y Switch 2, Wii U, PlayStation 4 y 5, Xbox One y Series X|S',
  },
];

/** La ficha de cuatro títulos: se elige tocando la portada, como en Buscar y Descubrir. */
export function TitleFile() {
  const [selected, setSelected] = useState(0);
  const item = EXAMPLES[selected];
  return (
    <div className="kata-panel relative isolate overflow-clip p-4 sm:p-8 lg:p-10">
      {/* La propia portada, desenfocada, da el color de fondo a la ficha. */}
      <MediaCover
        key={item.title}
        src={item.cover}
        alt=""
        fill
        sizes="64px"
        className="kata-landing-glow kata-fade-in -z-10 object-cover"
      />
      <div
        role="group"
        aria-label="Elige un título"
        className="grid max-w-lg grid-cols-4 gap-3 sm:gap-4"
      >
        {EXAMPLES.map(({ title, cover, type }, index) => (
          <MediaButton
            key={title}
            aria-label={`${title}, ${TYPE_LABELS[type].toLowerCase()}`}
            aria-pressed={index === selected}
            onClick={() => setSelected(index)}
            className="aspect-[2/3]"
          >
            <MediaCover src={cover} alt="" fill sizes="110px" className="object-cover" />
          </MediaButton>
        ))}
      </div>
      <div
        aria-live="polite"
        className="mt-8 grid items-start gap-8 lg:mt-10 lg:min-h-[21rem] lg:grid-cols-2 lg:gap-14"
      >
        <div>
          <h3 className="kata-title-section">{item.title}</h3>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">{item.by}</p>
          <p className="mt-6 text-5xl font-bold leading-none tracking-tight sm:text-7xl">
            {item.length}
          </p>
          {item.more && <p className="kata-copy mt-3">{item.more}</p>}
        </div>
        <div className="min-h-[17rem] space-y-7 lg:min-h-0">
          {item.synopsis && (
            <section>
              <h4 className="kata-title-dialog mb-2">Sinopsis</h4>
              <p className="kata-copy">{item.synopsis}</p>
            </section>
          )}
          {item.watch && (
            <section>
              <h4 className="kata-title-dialog mb-2">Dónde ver en España</h4>
              <h5 className="kata-label">{item.watch.label}</h5>
              <ul className="flex flex-wrap gap-x-5 gap-y-3">
                {item.watch.options.map(({ name, logo }) => (
                  <li key={name} className="flex items-center gap-2 text-sm">
                    <MediaCover
                      src={`${LOGOS}${logo}`}
                      alt=""
                      width={32}
                      height={32}
                      className="rounded-lg"
                    />
                    {name}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-[var(--text-secondary)]">
                Datos de dónde ver: JustWatch, diciembre de 2026
              </p>
            </section>
          )}
          {item.platforms && (
            <section>
              <h4 className="kata-title-dialog mb-2">Plataformas</h4>
              <p className="kata-copy">{item.platforms}</p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
