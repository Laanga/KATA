'use client';
import { useId, useState, type ReactNode } from 'react';
import { ExternalLink } from 'lucide-react';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { useTitleDetails } from '@/hooks/useTitleDetails';
import { TYPE_LABELS } from '@/lib/utils/constants';
import type { DetailsQuery, TitleDetails, WatchOption } from '@/types/details';
import type { MediaProvider } from '@/types/media';
import { MediaCover } from './MediaCover';

const SOURCES: Record<MediaProvider, string> = {
  tmdb: 'TMDB',
  igdb: 'IGDB',
  rawg: 'RAWG',
  'google-books': 'Google Books',
  openlibrary: 'Open Library',
};

/** Ficha de un título, guardado o no. Lo que ya se sabe aparece al momento. */
export function TitleDetailsDialog({
  media,
  onClose,
  actions,
}: {
  media: DetailsQuery;
  onClose: () => void;
  /** Acciones del pie, por ejemplo guardar desde la búsqueda. */
  actions?: ReactNode;
}) {
  const { details, loading, error, retry } = useTitleDetails(media);
  const isScreen = media.type === 'MOVIE' || media.type === 'SERIES';
  const author = media.author || details?.author;
  const year = media.releaseYear || details?.releaseYear;
  return (
    <Modal isOpen onClose={onClose} title="Ficha" size="lg">
      <div className="space-y-6">
        <div className="flex items-start gap-4 sm:gap-5">
          <div className="relative aspect-[2/3] w-28 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-white/5 sm:w-36">
            <MediaCover
              src={media.coverUrl || details?.coverUrl || ''}
              alt=""
              fill
              sizes="144px"
              className="object-cover"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="kata-title-section">{media.title}</h3>
            {author && <p className="text-sm text-[var(--text-secondary)]">{author}</p>}
            <p className="text-sm text-[var(--text-secondary)]">
              {[TYPE_LABELS[media.type], year].filter(Boolean).join(' · ')}
            </p>
            {!!details?.genres.length && (
              <p className="text-sm text-[var(--text-tertiary)]">
                {details.genres.slice(0, 4).join(', ')}
              </p>
            )}
          </div>
        </div>

        {loading ? (
          <DetailsSkeleton isScreen={isScreen} />
        ) : error ? (
          <div role="alert" className="kata-notice kata-notice--warning">
            <p>{error}</p>
            <Button variant="ghost" size="sm" className="mt-2" onClick={retry}>
              Reintentar
            </Button>
          </div>
        ) : details ? (
          <DetailsBody details={details} isScreen={isScreen} />
        ) : (
          <p className="kata-copy">No hemos encontrado más información de este título.</p>
        )}

        {actions && <div className="kata-action-row">{actions}</div>}
      </div>
    </Modal>
  );
}

function DetailsBody({ details, isScreen }: { details: TitleDetails; isScreen: boolean }) {
  const facts = factsOf(details);
  return (
    <>
      {facts.length > 0 && (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
          {facts.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-[var(--text-secondary)]">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <Synopsis text={details.synopsis} language={details.synopsisLanguage} />
      {isScreen && <WhereToWatch watch={details.watch} />}
      <div className="space-y-1 text-xs text-[var(--text-tertiary)]">
        {details.matchedBy === 'title' && (
          <p>
            La hemos buscado por el nombre y ha salido «{details.title}»
            {details.releaseYear ? ` (${details.releaseYear})` : ''}. Puede no ser la edición
            exacta.
          </p>
        )}
        <p>Datos de la ficha: {SOURCES[details.provider]}</p>
      </div>
    </>
  );
}

function Synopsis({ text, language }: { text?: string; language?: 'es' | 'en' }) {
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  if (!text) return <p className="kata-copy">Este título no tiene sinopsis en el catálogo.</p>;
  // Por debajo de esto cabe entera, o casi, en las cinco líneas de escritorio.
  const isLong = text.length > 480 || text.split('\n').length > 5;
  return (
    <section>
      <h4 className="kata-title-dialog mb-2">Sinopsis</h4>
      <p
        id={id}
        lang={language}
        className={`kata-copy whitespace-pre-line ${isLong && !expanded ? 'line-clamp-5' : ''}`}
      >
        {text}
      </p>
      {isLong && (
        <Button
          variant="ghost"
          size="sm"
          className="-ml-3 mt-1"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? 'Leer menos' : 'Leer más'}
        </Button>
      )}
      {language === 'en' && (
        <p className="mt-1 text-xs text-[var(--text-tertiary)]">Solo está disponible en inglés.</p>
      )}
    </section>
  );
}

function WhereToWatch({ watch }: { watch: TitleDetails['watch'] }) {
  const groups = (
    [
      ['Suscripción', watch?.subscription],
      ['Alquiler', watch?.rent],
      ['Compra', watch?.buy],
    ] satisfies [string, WatchOption[] | undefined][]
  ).filter(([, options]) => options?.length);
  return (
    <section>
      <h4 className="kata-title-dialog mb-2">Dónde ver en España</h4>
      {groups.length > 0 ? (
        <div className="space-y-4">
          {groups.map(([label, options]) => (
            <div key={label}>
              <h5 className="kata-label">{label}</h5>
              <ul className="flex flex-wrap gap-x-5 gap-y-3">
                {options!.map((option) => (
                  <li key={option.name} className="flex items-center gap-2 text-sm">
                    {option.logoUrl && (
                      <MediaCover
                        src={option.logoUrl}
                        alt=""
                        width={32}
                        height={32}
                        className="rounded-lg"
                      />
                    )}
                    {option.name}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <p className="kata-copy">No consta en suscripción, alquiler ni compra.</p>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-xs text-[var(--text-tertiary)]">Datos de dónde ver: JustWatch</p>
        {watch?.link && (
          <ButtonLink
            href={watch.link}
            target="_blank"
            rel="noreferrer"
            variant="outline"
            size="sm"
          >
            Ver enlaces en TMDB
            <ExternalLink size={14} aria-hidden="true" />
            <span className="sr-only">(se abre en otra pestaña)</span>
          </ButtonLink>
        )}
      </div>
    </section>
  );
}

function DetailsSkeleton({ isScreen }: { isScreen: boolean }) {
  return (
    <div role="status" aria-label="Cargando la ficha" className="space-y-6">
      <Skeleton className="h-5 w-48" />
      <div className="space-y-2">
        <Skeleton className="mb-3 h-6 w-24" />
        <Skeleton className="h-5" />
        <Skeleton className="h-5" />
        <Skeleton className="h-5" />
        <Skeleton className="h-5" />
        <Skeleton className="h-5 w-2/3" />
      </div>
      {isScreen && (
        <div className="space-y-3">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-8 w-64 max-w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      )}
      <Skeleton className="h-4 w-36" />
    </div>
  );
}

const duration = (minutes: number) =>
  [
    minutes >= 60 && `${Math.floor(minutes / 60)} h`,
    (minutes % 60 > 0 || minutes < 60) && `${minutes % 60} min`,
  ]
    .filter(Boolean)
    .join(' ');
const count = (total: number, one: string, many: string) =>
  `${total.toLocaleString('es-ES')} ${total === 1 ? one : many}`;

function factsOf(details: TitleDetails): [string, string][] {
  const facts: [string, string][] = [];
  if (details.runtimeMinutes) facts.push(['Duración', duration(details.runtimeMinutes)]);
  if (details.seasons?.length)
    facts.push([
      'Temporadas',
      `${details.seasons.length} (${count(
        details.seasons.reduce((total, season) => total + season.episodes, 0),
        'episodio',
        'episodios',
      )})`,
    ]);
  if (details.episodeMinutes)
    facts.push(['Por episodio', `Unos ${duration(details.episodeMinutes)}`]);
  if (details.pages) facts.push(['Páginas', details.pages.toLocaleString('es-ES')]);
  const { main, extras, complete } = details.hours ?? {};
  const hours = [
    main && `${main} h la historia`,
    extras && `${extras} h con extras`,
    complete && `${complete} h al completo`,
  ].filter(Boolean);
  if (hours.length) facts.push(['Para terminarlo', hours.join(', ')]);
  if (details.platforms?.length) facts.push(['Plataformas', details.platforms.join(', ')]);
  return facts;
}
