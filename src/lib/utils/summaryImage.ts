import type { MediaItem, MediaType } from '@/types/media';
import { TYPE_LABELS } from './constants';
import { formatScore } from './dashboard';
import { SITE_HOST } from './site';
import { monthNames, typeName, type YearSummary } from './yearSummary';

/*
 * Imagen para compartir. Se dibuja entera en el navegador: no pasa por ningún servidor ni tiene
 * dirección pública.
 */
export type SummaryFormat = 'vertical' | 'horizontal';

export const FORMAT_SIZE: Record<SummaryFormat, { width: number; height: number }> = {
  vertical: { width: 1080, height: 1920 },
  horizontal: { width: 1600, height: 900 },
};

type Cover = Pick<MediaItem, 'title' | 'type' | 'coverUrl' | 'rating'>;

/** Todo lo que aparece en la imagen, y nada más: la página lo enumera antes de compartir. */
export interface SummaryImageData {
  format: SummaryFormat;
  year: number;
  total: number;
  types: { type: MediaType; count: number }[];
  facts: { label: string; value: string; star?: boolean }[];
  best: { title: string; rating: number } | null;
  covers: Cover[];
  username?: string;
}

export function getSummaryImageData(
  summary: YearSummary,
  format: SummaryFormat,
  username?: string,
): SummaryImageData {
  const { ranked, best, busiest, total } = summary;
  // Las mejores primero; las que no tienen portada solo entran si faltan.
  const candidates = [
    ...ranked.filter((item) => item.coverUrl),
    ...ranked.filter((item) => !item.coverUrl),
  ];
  const shown = total < 5 ? total : format === 'horizontal' && total >= 9 ? 9 : 5;
  const facts: SummaryImageData['facts'] = [];
  if (summary.average !== null && total > 1)
    facts.push({ label: 'Nota media', value: formatScore(summary.average), star: true });
  // Un género que solo sale una vez no se ha repetido.
  if (summary.genres.length && (total === 1 || summary.genres[0].count > 1))
    facts.push({
      label: total > 1 ? 'Género más repetido' : 'Género',
      value: summary.genres[0].name,
    });
  // En público, un mes solo si todas las fechas son fiables. En horizontal no hay sitio para tres.
  if (busiest && summary.exact === total && (format === 'vertical' || facts.length < 2))
    facts.push({ label: 'Mes con más títulos', value: monthNames(busiest.months) });
  return {
    format,
    year: summary.year,
    total,
    types: summary.byType,
    facts,
    best: best && total > 1 ? { title: best.title, rating: best.rating! } : null,
    covers: candidates
      .slice(0, shown)
      .map(({ title, type, coverUrl, rating }) => ({ title, type, coverUrl, rating })),
    ...(username ? { username } : {}),
  };
}

const headline = (total: number) => (total === 1 ? 'título terminado' : 'títulos terminados');

/** La imagen en palabras: para quien no la ve y para saber qué se va a publicar. */
export function describeSummaryImage(data: SummaryImageData): string[] {
  return [
    `${data.total} ${headline(data.total)} en ${data.year}`,
    data.types.map(({ type, count }) => `${count} ${typeName(type, count)}`).join(', '),
    ...data.facts.map(({ label, value, star }) => `${label}: ${value}${star ? ' de 5' : ''}`),
    ...(data.best
      ? [`Mejor valorado: ${data.best.title}, ${formatScore(data.best.rating)} de 5`]
      : []),
    `${data.covers.length === 1 ? 'Portada' : 'Portadas'}: ${data.covers.map((cover) => cover.title).join(', ')}`,
    ...(data.username ? [`Tu nombre de usuario: ${data.username}`] : []),
  ];
}

const SOURCES: Record<string, string> = {
  'image.tmdb.org': 'TMDB',
  'images.igdb.com': 'IGDB',
  'books.google.com': 'Google Books',
  'covers.openlibrary.org': 'Open Library',
  'media.rawg.io': 'RAWG',
  'upload.wikimedia.org': 'Wikimedia',
};

function sourceOf(url: string) {
  try {
    return SOURCES[new URL(url).hostname];
  } catch {
    return undefined;
  }
}

/** Crédito solo de los catálogos cuyas portadas se han llegado a dibujar. */
export function coverCredit(urls: string[]) {
  const names = Object.values(SOURCES).filter((name) => urls.some((url) => sourceOf(url) === name));
  return names.length
    ? `Portadas: ${new Intl.ListFormat('es', { type: 'conjunction' }).format(names)}`
    : '';
}

// Medidas que admite el optimizador con la configuración por defecto de Next (calidad, solo 75).
const WIDTHS = [256, 384, 640, 750, 828];

/** Mismo origen: una portada pedida a su catálogo impediría exportar el lienzo. */
export function optimizedCoverUrl(url: string, slotWidth: number) {
  const width = WIDTHS.find((candidate) => candidate >= slotWidth) ?? WIDTHS[WIDTHS.length - 1];
  // IGDB sirve la misma portada al doble de tamaño.
  const source = url.replace('/t_cover_big/', '/t_cover_big_2x/');
  return `/_next/image?url=${encodeURIComponent(source)}&w=${width}&q=75`;
}

const loaded = new Map<string, Promise<HTMLImageElement | null>>();

function loadCover(src: string) {
  const known = loaded.get(src);
  if (known) return known;
  const request = new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image();
    const finish = (result: HTMLImageElement | null) => {
      clearTimeout(timer);
      // Un fallo no se recuerda: al volver a dibujar se intenta otra vez.
      if (!result) loaded.delete(src);
      resolve(result);
    };
    const timer = setTimeout(() => finish(null), 10_000);
    image.onload = () => finish(image);
    image.onerror = () => finish(null);
    image.src = src;
  });
  loaded.set(src, request);
  return request;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
const GAP = 24;

/** Solo hay sitio para el título al lado con una portada, o con varias apiladas en estrecho. */
const hasTitlesBeside = ({ format, covers }: SummaryImageData) =>
  covers.length === 1 || covers.length === 4 || (covers.length === 3 && format === 'vertical');

/** Lo que baja el bloque de portadas en vertical cuando faltan datos debajo. */
const coverShift = ({ best, facts }: SummaryImageData) =>
  (Number(!best) + Number(!facts.length)) * 50;

/**
 * Huecos de las portadas. La primera siempre domina. Con dos van a la par, con tres o cuatro el
 * resto se apila a su derecha y desde cinco forman una cuadrícula.
 */
function coverSlots(data: SummaryImageData): Box[] {
  const count = data.covers.length;
  const vertical = data.format === 'vertical';
  const area: Box = vertical
    ? { x: 72, y: 838 + coverShift(data), w: 936, h: 660 }
    : { x: 800, y: 72, w: 728, h: 756 };
  if (count >= 5) {
    const rows = count >= 9 ? 3 : 2;
    const w = (area.w - GAP * 3) / 4;
    const h = rows === 3 ? (area.h - GAP * 2) / 3 : w * 1.5;
    const top = area.y + (area.h - (h * rows + GAP * (rows - 1))) / 2;
    const cells = Array.from({ length: rows * 4 }, (_, i) => ({
      row: Math.floor(i / 4),
      col: i % 4,
    }))
      .filter(({ row, col }) => row > 1 || col > 1)
      .map(({ row, col }) => ({ x: area.x + col * (w + GAP), y: top + row * (h + GAP), w, h }));
    return [{ x: area.x, y: top, w: w * 2 + GAP, h: h * 2 + GAP }, ...cells];
  }
  if (count === 2) {
    const w = (area.w - GAP) / 2;
    const h = w * 1.5;
    const y = area.y + (area.h - h) / 2;
    return [0, 1].map((i) => ({ x: area.x + i * (w + GAP), y, w, h }));
  }
  // En horizontal, tres llenan el ancho sin texto y cuatro encogen para dejar sitio a los títulos.
  const h = vertical || count === 1 ? 660 : count === 3 ? 712 : 540;
  const y = area.y + (area.h - h) / 2;
  const main = { x: area.x, y, w: h / 1.5, h };
  const side = count - 1;
  const sideHeight = side ? (h - GAP * (side - 1)) / side : 0;
  return [
    main,
    ...Array.from({ length: side }, (_, i) => ({
      x: main.x + main.w + GAP,
      y: y + i * (sideHeight + GAP),
      w: sideHeight / 1.5,
      h: sideHeight,
    })),
  ];
}

export interface SummaryAssets {
  family: string;
  covers: (HTMLImageElement | null)[];
}

/** Espera a la tipografía y a las portadas. Lo que falle llega como `null`. */
export async function loadSummaryAssets(data: SummaryImageData): Promise<SummaryAssets> {
  const family = getComputedStyle(document.body).fontFamily || 'sans-serif';
  // El texto decide qué ficheros hacen falta: latino, latino extendido y el kanji de la marca.
  const text = `Kata型 ${describeSummaryImage(data).join(' ')}`;
  const fonts = Promise.all(
    [400, 600, 700].map((weight) => document.fonts.load(`${weight} 40px ${family}`, text)),
  ).catch(() => null);
  const slots = coverSlots(data);
  const [covers] = await Promise.all([
    Promise.all(
      data.covers.map(({ coverUrl }, index) =>
        coverUrl ? loadCover(optimizedCoverUrl(coverUrl, slots[index].w)) : null,
      ),
    ),
    fonts,
  ]);
  return { family, covers };
}

const COLOR = {
  text: '#f9fafb',
  secondary: '#d1d5db',
  tertiary: '#9ca3af',
  accent: '#10b981',
  accentText: '#6ee7b7',
  gold: '#fbbf24',
  border: 'rgba(255, 255, 255, 0.12)',
  placeholder: '#12211c',
};
const TYPE_COLOR: Record<MediaType, string> = {
  BOOK: '#8b5cf6',
  GAME: '#ef4444',
  MOVIE: '#3b82f6',
  SERIES: '#10b981',
};

/** Parte un texto en líneas; una palabra que no cabe se corta y lo que sobra acaba en «…». */
export function wrapText(
  measure: (text: string) => number,
  text: string,
  width: number,
  maxLines: number,
): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.trim().split(/\s+/)) {
    const joined = line ? `${line} ${word}` : word;
    if (measure(joined) <= width) {
      line = joined;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    for (const char of word) {
      if (line && measure(line + char) > width) {
        lines.push(line);
        line = '';
      }
      line += char;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = [...kept[maxLines - 1]];
  while (last.length && measure(`${last.join('').trimEnd()}…`) > width) last = last.slice(0, -1);
  kept[maxLines - 1] = `${last.join('').trimEnd()}…`;
  return kept;
}

export function drawSummary(
  canvas: HTMLCanvasElement,
  data: SummaryImageData,
  { family, covers }: SummaryAssets,
) {
  const { width, height } = FORMAT_SIZE[data.format];
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Este navegador no puede dibujar la imagen');
  const vertical = data.format === 'vertical';
  const margin = 72;
  const column = vertical ? width - margin * 2 : 640;

  const setFont = (size: number, weight: number) => {
    ctx.font = `${weight} ${size}px ${family}`;
  };
  const measure = (text: string) => ctx.measureText(text).width;
  /** Una línea: primero encoge hasta `min` y, si aún no cabe, se corta. Devuelve su ancho. */
  const line = (
    text: string,
    x: number,
    y: number,
    { size, min = size, weight = 400, color = COLOR.text, maxWidth = column }: LineStyle,
  ) => {
    let current = size;
    setFont(current, weight);
    while (current > min && measure(text) > maxWidth) setFont((current -= 2), weight);
    const [fitted = ''] = wrapText(measure, text, maxWidth, 1);
    ctx.fillStyle = color;
    ctx.fillText(fitted, x, y);
    return measure(fitted);
  };
  const star = (x: number, y: number, size: number) => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const radius = (size / 2) * (i % 2 ? 0.45 : 1);
      const angle = (Math.PI / 5) * i - Math.PI / 2;
      ctx.lineTo(x + size / 2 + radius * Math.cos(angle), y + radius * Math.sin(angle));
    }
    ctx.closePath();
    ctx.fillStyle = COLOR.gold;
    ctx.fill();
  };

  // Fondo
  const background = ctx.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, '#0a0a0a');
  background.addColorStop(1, '#141414');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, width * 0.9);
  glow.addColorStop(0, 'rgba(16, 185, 129, 0.22)');
  glow.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Marca y, si se ha pedido, nombre de usuario
  let y = vertical ? 160 : 112;
  const brandSize = vertical ? 52 : 44;
  const brand = line('Kata', margin, y, { size: brandSize, weight: 700 });
  const kanjiX = margin + brand + brandSize * 0.22;
  const kanji = line('型', kanjiX, y, { size: brandSize, weight: 700, color: COLOR.accent });
  if (data.username) {
    const from = kanjiX + kanji + 40;
    ctx.textAlign = 'right';
    line(data.username, margin + column, y, {
      size: vertical ? 40 : 32,
      min: 26,
      weight: 600,
      color: COLOR.secondary,
      maxWidth: margin + column - from,
    });
    ctx.textAlign = 'left';
  }

  // Cifra
  y += vertical ? 342 : 226;
  const numberSize = vertical ? 360 : 240;
  // El hueco que cada cifra trae a su izquierda se nota a este tamaño: se alinea por el trazo.
  setFont(numberSize, 700);
  const bearing = ctx.measureText(String(data.total)).actualBoundingBoxLeft;
  line(String(data.total), margin + bearing, y, { size: numberSize, min: 120, weight: 700 });
  y += vertical ? 88 : 68;
  const phraseSize = vertical ? 56 : 46;
  const phrase = line(`${headline(data.total)} en`, margin, y, { size: phraseSize, weight: 600 });
  line(String(data.year), margin + phrase + phraseSize * 0.28, y, {
    size: phraseSize,
    weight: 700,
    color: COLOR.accentText,
  });

  // Formatos: solo los que hay
  y += vertical ? 104 : 86;
  const typeWidth = column / 4;
  data.types.forEach(({ type, count }, index) => {
    const x = margin + index * typeWidth;
    line(String(count), x, y, { size: vertical ? 60 : 50, weight: 700, maxWidth: typeWidth - 16 });
    const dot = vertical ? 14 : 12;
    const labelY = y + (vertical ? 48 : 42);
    ctx.beginPath();
    ctx.arc(x + dot / 2, labelY - dot * 0.72, dot / 2, 0, Math.PI * 2);
    ctx.fillStyle = TYPE_COLOR[type];
    ctx.fill();
    line(typeName(type, count), x + dot + 10, labelY, {
      size: vertical ? 32 : 28,
      color: COLOR.secondary,
      maxWidth: typeWidth - dot - 26,
    });
  });

  // Portadas
  const slots = coverSlots(data);
  const titlesBeside = hasTitlesBeside(data);
  const drawn: string[] = [];
  data.covers.forEach((cover, index) => {
    const box = slots[index];
    const image = covers[index];
    const radius = Math.min(28, box.w * 0.075);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(box.x, box.y, box.w, box.h, radius);
    ctx.clip();
    if (image && image.naturalWidth && image.naturalHeight) {
      drawn.push(cover.coverUrl);
      const scale = Math.max(box.w / image.naturalWidth, box.h / image.naturalHeight);
      const w = image.naturalWidth * scale;
      const h = image.naturalHeight * scale;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, box.x + (box.w - w) / 2, box.y + (box.h - h) / 2, w, h);
    } else {
      ctx.fillStyle = COLOR.placeholder;
      ctx.fillRect(box.x, box.y, box.w, box.h);
      const size = Math.max(20, Math.min(48, Math.round(box.w * 0.115)));
      setFont(size, 600);
      // Si el título ya va al lado, repetirlo dentro sobra.
      const isBeside = titlesBeside && (index > 0 || data.covers.length === 1);
      const label = isBeside ? TYPE_LABELS[cover.type] : cover.title;
      const lines = wrapText(measure, label, box.w - size * 1.6, 5);
      ctx.fillStyle = COLOR.secondary;
      ctx.textAlign = 'center';
      const lead = size * 1.25;
      const top = box.y + box.h / 2 - ((lines.length - 1) * lead) / 2 + size * 0.36;
      lines.forEach((text, i) => ctx.fillText(text, box.x + box.w / 2, top + i * lead));
      ctx.textAlign = 'left';
    }
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(box.x + 1, box.y + 1, box.w - 2, box.h - 2, radius);
    ctx.strokeStyle = COLOR.border;
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  // Título y nota al lado, donde hay sitio
  const beside = (cover: Cover, box: Box, size: number, maxLines: number) => {
    const x = box.x + box.w + 28;
    setFont(size, 600);
    const lines = wrapText(measure, cover.title, width - margin - x, maxLines);
    const lead = size * 1.25;
    const ratingSize = Math.round(size * 0.9);
    const total = lines.length * lead + (cover.rating === null ? 0 : ratingSize * 1.6);
    let baseline = box.y + (box.h - total) / 2 + size;
    ctx.fillStyle = COLOR.text;
    for (const text of lines) {
      ctx.fillText(text, x, baseline);
      baseline += lead;
    }
    if (cover.rating !== null) {
      baseline += ratingSize * 0.35;
      star(x, baseline - ratingSize * 0.37, ratingSize);
      line(formatScore(cover.rating), x + ratingSize + 10, baseline, {
        size: ratingSize,
        weight: 600,
        color: COLOR.gold,
      });
    }
  };
  if (data.covers.length === 1) beside(data.covers[0], slots[0], vertical ? 52 : 38, 6);
  else if (titlesBeside)
    data.covers.slice(1).forEach((cover, i) => beside(cover, slots[i + 1], vertical ? 34 : 26, 3));

  // Mejor valorado y datos
  const label = { size: vertical ? 28 : 24, color: COLOR.tertiary };
  const best = (at: number) => {
    if (!data.best) return;
    const size = vertical ? 42 : 34;
    line('Mejor valorado', margin, at, label);
    const score = formatScore(data.best.rating);
    setFont(size, 700);
    const room = size + 10 + measure(score) + 28;
    const title = line(data.best.title, margin, at + size * 1.25, {
      size,
      min: size - 8,
      weight: 600,
      maxWidth: column - room,
    });
    star(margin + title + 28, at + size * 1.25 - size * 0.37, size);
    line(score, margin + title + 28 + size + 10, at + size * 1.25, {
      size,
      weight: 700,
      color: COLOR.gold,
    });
  };
  const facts = (at: number) => {
    // La nota media ocupa poco: el resto se reparte lo que deja.
    const scoreWidth = data.facts.some((fact) => fact.star) ? column * 0.26 : 0;
    const others = data.facts.filter((fact) => !fact.star).length;
    let x = margin;
    data.facts.forEach((fact) => {
      const w = fact.star ? scoreWidth : (column - scoreWidth) / others;
      const size = vertical ? 42 : 34;
      line(fact.label, x, at, { ...label, min: 20, maxWidth: w - 24 });
      const offset = fact.star ? size + 10 : 0;
      if (fact.star) star(x, at + size * 1.25 - size * 0.37, size);
      line(fact.value, x + offset, at + size * 1.25, {
        size,
        min: 24,
        weight: 600,
        maxWidth: w - 24 - offset,
      });
      x += w;
    });
  };
  if (vertical) {
    const top = 1556 + coverShift(data);
    best(top);
    facts(data.best ? top + 116 : top);
  } else {
    best(y + 108);
    facts(data.best ? y + 208 : y + 108);
  }

  // Pie
  const footer = vertical ? 1808 : 828;
  const address = line(SITE_HOST, margin, footer, {
    size: vertical ? 30 : 24,
    weight: 600,
    color: COLOR.secondary,
  });
  const credit = coverCredit(drawn);
  if (credit)
    if (vertical) line(credit, margin, footer + 40, { size: 24, color: COLOR.tertiary });
    else
      line(credit, margin + address + 24, footer, {
        size: 20,
        min: 16,
        color: COLOR.tertiary,
        maxWidth: column - address - 24,
      });
}

interface LineStyle {
  size: number;
  min?: number;
  weight?: number;
  color?: string;
  maxWidth?: number;
}
