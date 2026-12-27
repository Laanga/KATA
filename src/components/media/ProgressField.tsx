'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { NativeSelect, TextInput } from '@/components/ui/Field';
import { useTitleDetails } from '@/hooks/useTitleDetails';
import { cleanProgress, sameProgress } from '@/lib/utils/progress';
import type { DetailsQuery } from '@/types/details';
import type { MediaProgress, MediaType } from '@/types/media';

const LABELS: Record<MediaType, { current: string; total: string; totalOf?: string }> = {
  BOOK: { current: 'Página', total: 'Total de páginas' },
  MOVIE: { current: 'Minuto', total: 'Duración en minutos' },
  SERIES: { current: 'Episodio', total: 'Total', totalOf: ' de episodios de la temporada' },
  GAME: { current: 'Horas jugadas', total: 'Total estimado' },
};

const toText = (value?: number) =>
  value === undefined ? '' : String(Math.round(value * 10) / 10).replace('.', ',');
const toNumber = (text: string) => (text ? Number(text.replace(',', '.')) : undefined);
const onlyDigits = (text: string) => text.replace(/\D/g, '').slice(0, 5);
const oneDecimal = (text: string) =>
  text
    .replace(/\./g, ',')
    .replace(/[^\d,]/g, '')
    .match(/^\d{0,5}(,\d?)?/)![0];

export function ProgressField({
  media,
  value,
  onChange,
}: {
  media: DetailsQuery;
  value: MediaProgress | null;
  onChange: (progress: MediaProgress | null) => void;
}) {
  const id = useId();
  const { details, loading, error } = useTitleDetails(media);
  const { type } = media;
  const isSeries = type === 'SERIES';
  const labels = LABELS[type];
  const clean = type === 'GAME' ? oneDecimal : onlyDigits;

  const [initial] = useState(value);
  const [touched, setTouched] = useState(false);
  const [currentText, setCurrentText] = useState(toText(value?.current));
  const [currentTyped, setCurrentTyped] = useState(false);
  // Sin tocar (`null`) se propone lo guardado o lo que diga el catálogo.
  const [totalText, setTotalText] = useState<string | null>(null);
  const [seasonText, setSeasonText] = useState(value ? toText(value.season) : '1');
  // Si ya está escribiendo la temporada, no se le cambia el campo por un desplegable.
  const [typesSeason, setTypesSeason] = useState(false);

  const seasons = isSeries
    ? details?.seasons?.filter((s) => s.number > 0 && s.episodes > 0)
    : undefined;
  const season = toNumber(seasonText);
  const savedTotal = !isSeries || season === initial?.season ? initial?.total : undefined;
  const catalogTotal = {
    BOOK: details?.pages,
    MOVIE: details?.runtimeMinutes,
    GAME: details?.hours?.main,
    SERIES: seasons?.find((s) => s.number === season)?.episodes,
  }[type];
  const shownTotal = totalText ?? toText(savedTotal ?? catalogTotal);
  const current = toNumber(currentText);
  const total = toNumber(shownTotal);

  const next =
    current === undefined
      ? null
      : cleanProgress(type, { current, total, season: isSeries ? season : undefined });

  // Se avisa desde aquí y no en cada tecla porque el total puede llegar del catálogo después de
  // escribir por dónde va. Sin tocar nada, no se avisa.
  const reported = useRef(value);
  useEffect(() => {
    if (!touched || sameProgress(next, reported.current)) return;
    reported.current = next;
    onChange(next);
  });

  function changeSeason(text: string) {
    setTouched(true);
    setSeasonText(text);
    // Otra temporada se empieza por el principio, salvo que ya haya escrito el episodio.
    if (initial && !currentTyped)
      setCurrentText(toNumber(text) === initial.season ? toText(initial.current) : '1');
    if (seasons?.length) setTotalText(null);
  }

  const over = current !== undefined && !!total && current > total && type !== 'GAME';
  const fromCatalog = totalText === null && savedTotal === undefined && !!catalogTotal;
  const hint = over
    ? 'Pasa del total indicado. Corrígelo o se guardará sin él.'
    : loading && !shownTotal
      ? 'Buscando el total. Puedes ir escribiendo.'
      : fromCatalog
        ? type === 'GAME'
          ? 'El total es la duración media. Cámbialo o bórralo si quieres.'
          : 'El total viene del catálogo. Cámbialo si el tuyo es distinto.'
        : error && !shownTotal
          ? 'No se ha podido buscar el total. Escríbelo si lo sabes; es opcional.'
          : 'El total es opcional.';

  const known = seasons?.map((s) => String(s.number)) ?? [];
  const options = known.includes(seasonText) ? known : [seasonText, ...known];

  return (
    <fieldset>
      <legend className="kata-label">¿Por dónde vas?</legend>
      <div className={isSeries ? 'grid grid-cols-3 gap-3' : 'grid grid-cols-2 gap-3'}>
        {isSeries && (
          <div>
            <label htmlFor={`${id}-season`} className="kata-label">
              Temporada
            </label>
            {seasons?.length && !typesSeason ? (
              <NativeSelect
                id={`${id}-season`}
                value={seasonText}
                onChange={(e) => changeSeason(e.target.value)}
              >
                {options.map((option) => (
                  <option key={option} value={option}>
                    {option || 'Sin indicar'}
                  </option>
                ))}
              </NativeSelect>
            ) : (
              <TextInput
                id={`${id}-season`}
                inputMode="numeric"
                autoComplete="off"
                value={seasonText}
                onFocus={() => setTypesSeason(true)}
                onChange={(e) => changeSeason(onlyDigits(e.target.value).slice(0, 3))}
              />
            )}
          </div>
        )}
        <div>
          <label htmlFor={`${id}-current`} className="kata-label">
            {labels.current}
          </label>
          <TextInput
            id={`${id}-current`}
            inputMode={type === 'GAME' ? 'decimal' : 'numeric'}
            autoComplete="off"
            value={currentText}
            onChange={(e) => {
              setTouched(true);
              setCurrentTyped(true);
              setCurrentText(clean(e.target.value));
            }}
          />
        </div>
        <div>
          <label htmlFor={`${id}-total`} className="kata-label">
            {labels.total}
            {labels.totalOf && <span className="sr-only">{labels.totalOf}</span>}
          </label>
          <TextInput
            id={`${id}-total`}
            inputMode={type === 'GAME' ? 'decimal' : 'numeric'}
            autoComplete="off"
            aria-describedby={`${id}-hint`}
            value={shownTotal}
            onChange={(e) => {
              setTouched(true);
              setTotalText(clean(e.target.value));
            }}
          />
        </div>
      </div>
      <p id={`${id}-hint`} role="status" className="mt-2 text-xs text-[var(--text-secondary)]">
        {hint}
      </p>
    </fieldset>
  );
}
