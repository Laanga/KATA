/** Dirección pública de Kata, sin barra final. */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://katalibrary.vercel.app'
).replace(/\/$/, '');
