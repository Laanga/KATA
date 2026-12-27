'use client';
import Image, { type ImageProps } from 'next/image';
import { useState } from 'react';
const trusted = [
  'image.tmdb.org',
  'images.igdb.com',
  'books.google.com',
  'covers.openlibrary.org',
  'media.rawg.io',
  'images-na.ssl-images-amazon.com',
  'm.media-amazon.com',
  'upload.wikimedia.org',
  'lh3.googleusercontent.com',
];
type CoverProps = ImageProps & { fallback?: string };
function safeSource(src: ImageProps['src'], fallback: string): ImageProps['src'] {
  if (typeof src !== 'string') return src;
  if (src.startsWith('/') && !src.startsWith('//')) return src;
  try {
    const url = new URL(src);
    if (
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      url.origin === new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin
    )
      return src;
    if (
      url.protocol === 'https:' &&
      (trusted.includes(url.hostname) || url.hostname.endsWith('.supabase.co'))
    )
      return src;
  } catch {}
  return fallback;
}
function Cover({ src, alt, fallback = '/placeholder-cover.svg', ...props }: CoverProps) {
  const [failed, setFailed] = useState(false);
  return (
    <Image
      {...props}
      alt={alt}
      src={failed ? fallback : safeSource(src, fallback)}
      onError={() => setFailed(true)}
    />
  );
}
export function MediaCover(props: CoverProps) {
  return <Cover key={String(props.src)} {...props} />;
}
