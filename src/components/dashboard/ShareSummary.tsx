'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { Checkbox, Chip } from '@/components/ui/Choice';
import { Panel } from '@/components/ui/Panel';
import { cn } from '@/lib/utils/cn';
import {
  describeSummaryImage,
  drawSummary,
  FORMAT_SIZE,
  getSummaryImageData,
  loadSummaryAssets,
  type SummaryFormat,
  type SummaryImageData,
} from '@/lib/utils/summaryImage';
import type { YearSummary } from '@/lib/utils/yearSummary';

const FORMATS: { id: SummaryFormat; label: string }[] = [
  { id: 'vertical', label: 'Vertical, para historias' },
  { id: 'horizontal', label: 'Horizontal, para X' },
];

const toFile = (canvas: HTMLCanvasElement, name: string) =>
  new Promise<File>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(new File([blob], name, { type: 'image/png' })) : reject(new Error('PNG')),
      'image/png',
    ),
  );

function canShare(file: File) {
  try {
    return !!navigator.canShare?.({ files: [file] });
  } catch {
    return false;
  }
}

function download(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  // Safari lee el enlace después del clic.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function ShareSummary({ summary, username }: { summary: YearSummary; username?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [format, setFormat] = useState<SummaryFormat>('vertical');
  const [withName, setWithName] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // El fichero se prepara al dibujar: al pulsar «Compartir», Safari no admite esperas.
  const [result, setResult] = useState<{ data: SummaryImageData; file: File | null } | null>(null);

  const data = useMemo(
    () => getSummaryImageData(summary, format, withName ? username : undefined),
    [summary, format, withName, username],
  );
  const file = result?.data === data ? result.file : null;
  const failed = result?.data === data && !result.file;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const assets = await loadSummaryAssets(data);
        const canvas = canvasRef.current;
        if (cancelled || !canvas) return;
        drawSummary(canvas, data, assets);
        const image = await toFile(canvas, `kata-${data.year}-${data.format}.png`);
        if (!cancelled) setResult({ data, file: image });
      } catch {
        if (!cancelled) setResult({ data, file: null });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [data, attempt]);

  const share = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      // Cerrar el menú de compartir no es un fallo.
      if (error instanceof Error && error.name === 'AbortError') return;
      toast.error('No se pudo compartir. Descarga la imagen y súbela tú.');
    }
  };

  const { width, height } = FORMAT_SIZE[format];
  const contents = describeSummaryImage(data);
  return (
    <Panel className="p-5 sm:p-6">
      <h2 className="kata-title-section">Compártelo</h2>
      <p className="kata-copy mt-2 mb-6">
        La imagen se crea en tu dispositivo. Nadie la ve hasta que tú la envíes.
      </p>
      <div className="grid items-start gap-6 md:grid-cols-2">
        <div>
          <canvas
            ref={canvasRef}
            width={width}
            height={height}
            role="img"
            aria-label={`Vista previa. ${contents.join('. ')}`}
            aria-busy={!file && !failed}
            className={cn(
              'mx-auto block h-auto w-full rounded-[var(--kata-radius-card)] border border-[var(--kata-border)] bg-[var(--bg-primary)] transition-opacity motion-reduce:transition-none',
              format === 'vertical' && 'max-w-72',
              !file && 'opacity-40',
            )}
          />
        </div>
        <div className="space-y-6">
          <div role="group" aria-label="Formato de la imagen" className="flex flex-wrap gap-2">
            {FORMATS.map(({ id, label }) => (
              <Chip key={id} selected={format === id} onClick={() => setFormat(id)}>
                {label}
              </Chip>
            ))}
          </div>
          {username && (
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
              <Checkbox
                checked={withName}
                onChange={(event) => setWithName(event.target.checked)}
              />
              Incluir mi nombre de usuario
            </label>
          )}
          <div>
            <h3 className="kata-title-dialog">Qué se verá</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm break-words text-[var(--text-secondary)]">
              {contents.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-[var(--text-secondary)]">
              {withName && username
                ? 'No incluye tu correo ni tus notas personales.'
                : 'No incluye tu nombre, tu correo ni tus notas personales.'}
            </p>
          </div>
          {summary.unconfirmed.length > 0 && (
            <p className="kata-notice kata-notice--warning">
              {summary.unconfirmed.length === 1
                ? 'Cuenta 1 título con la fecha en que se guardó, sin confirmar.'
                : `Cuenta ${summary.unconfirmed.length} títulos con la fecha en que se guardaron, sin confirmar.`}
            </p>
          )}
          {failed ? (
            <div role="alert" className="kata-notice kata-notice--error space-y-3">
              <p>No se ha podido crear la imagen.</p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setResult(null);
                  setAttempt((value) => value + 1);
                }}
              >
                Reintentar
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-3">
              {file && canShare(file) && (
                <Button onClick={() => void share()}>
                  <Share2 size={16} aria-hidden="true" />
                  Compartir
                </Button>
              )}
              <Button
                variant={file && canShare(file) ? 'secondary' : 'primary'}
                isLoading={!file}
                onClick={() => file && download(file)}
              >
                {file && <Download size={16} aria-hidden="true" />}
                {file ? 'Descargar' : 'Preparando la imagen'}
              </Button>
            </div>
          )}
        </div>
      </div>
    </Panel>
  );
}
