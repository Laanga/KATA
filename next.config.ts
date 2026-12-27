import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';
import withPWA from '@ducanh2912/next-pwa';
import { OLD_HOST } from './src/lib/utils/site';

const isDevelopment = process.env.NODE_ENV === 'development';

function getHostnameFromUrl(value?: string): string | null {
  if (!value) return null;

  try {
    return new URL(value).hostname;
  } catch {
    return null;
  }
}

const supabaseHostname = getHostnameFromUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
const supabaseRemotePattern = supabaseHostname
  ? {
      protocol: new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).protocol.replace(':', '') as
        'http' | 'https',
      hostname: supabaseHostname,
      port: new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).port,
    }
  : { protocol: 'https' as const, hostname: '*.supabase.co' };
const supabaseCspOrigin = supabaseHostname
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).origin
  : 'https://*.supabase.co';

const nextConfig: NextConfig = {
  turbopack: {
    // Anclar la raíz del workspace al directorio del proyecto.
    // Sin esto, Next detecta el package-lock.json que tienes en /Users/langa/
    // y resuelve los módulos desde ahí, rompiendo tailwind/etc en dev.
    root: process.cwd(),
  },
  poweredByHeader: false,
  images: {
    // Las portadas no cambian de contenido en la misma URL: evita volver a optimizarlas.
    minimumCacheTTL: 60 * 60 * 24 * 31,
    remotePatterns: [
      // APIs de medios
      { protocol: 'https', hostname: 'image.tmdb.org' },
      { protocol: 'https', hostname: 'images.igdb.com' },
      { protocol: 'https', hostname: 'books.google.com' },
      { protocol: 'https', hostname: 'covers.openlibrary.org' },
      { protocol: 'https', hostname: 'media.rawg.io' },
      // Supabase Storage (para avatares)
      supabaseRemotePattern,
      // Otras fuentes de imágenes
      { protocol: 'https', hostname: 'images-na.ssl-images-amazon.com' },
      { protocol: 'https', hostname: 'm.media-amazon.com' },
      { protocol: 'https', hostname: 'upload.wikimedia.org' },
      // Google user content (avatares de Google OAuth)
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
    ],
  },

  async redirects() {
    // El resto de páginas del dominio antiguo las mueve src/proxy.ts, que no ve estas dos rutas.
    // `/api` sigue atendiéndose allí por el conector personal (docs/CONECTOR-MCP.md).
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');
    if (!siteUrl || getHostnameFromUrl(siteUrl) === OLD_HOST) return [];
    return ['/mcp', '/.well-known/:path*'].map((source) => ({
      source,
      has: [{ type: 'host' as const, value: OLD_HOST }],
      destination: `${siteUrl}${source}`,
      permanent: false,
    }));
  },

  async headers() {
    return [
      { source: '/api/:path*', headers: [{ key: 'Cache-Control', value: 'private, no-store' }] },
      { source: '/auth/:path*', headers: [{ key: 'Cache-Control', value: 'private, no-store' }] },
      {
        // Sin las rutas de acceso y permiso: Claude y ChatGPT las abren en una ventana emergente
        // y esta cabecera rompería el aviso de que la conexión ha terminado.
        source: '/:page(library|search|discover|profile|onboarding)/:path*',
        headers: [{ key: 'Cross-Origin-Opener-Policy', value: 'same-origin' }],
      },
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          {
            key: 'Strict-Transport-Security',
            value: isDevelopment ? 'max-age=300' : 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
          },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              // React solo necesita eval en desarrollo.
              `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ''}`,
              "style-src 'self' 'unsafe-inline'",
              `img-src 'self' data: https://image.tmdb.org https://images.igdb.com https://books.google.com https://covers.openlibrary.org https://media.rawg.io ${supabaseCspOrigin} https://images-na.ssl-images-amazon.com https://m.media-amazon.com https://upload.wikimedia.org https://lh3.googleusercontent.com`,
              "font-src 'self' data:",
              `connect-src 'self' ${supabaseCspOrigin} https://*.vercel-analytics.com https://image.tmdb.org https://images.igdb.com https://books.google.com https://covers.openlibrary.org https://media.rawg.io https://lh3.googleusercontent.com`,
              "frame-src 'none'",
              "frame-ancestors 'none'",
              "object-src 'none'",
              "form-action 'self'",
              "base-uri 'self'",
              "manifest-src 'self'",
              "worker-src 'self' blob:",
            ].join('; '),
          },
        ],
      },
    ];
  },
};

// PWA configuration
const configureNext = (phase: string) => {
  // Only enable PWA in production builds
  if (phase === PHASE_DEVELOPMENT_SERVER) {
    return nextConfig;
  }

  const pwaConfig = withPWA({
    dest: 'public',
    disable: false,
    register: true,
    cacheStartUrl: false,
    dynamicStartUrl: false,
    cacheOnFrontEndNav: false,
    // Recargar al recuperar la conexión borraría lo que se estuviera escribiendo.
    reloadOnOnline: false,
    extendDefaultRuntimeCaching: false,
    workboxOptions: {
      skipWaiting: true,
      clientsClaim: true,
      importScripts: ['/cache-cleanup.js'],
      runtimeCaching: [
        // Never cache Supabase auth or private records, even offline.
        {
          urlPattern: new RegExp(
            `^${supabaseCspOrigin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/|^https://[^/]+\\.supabase\\.co/`,
          ),
          handler: 'NetworkOnly',
        },
        {
          urlPattern: ({ url, sameOrigin }) =>
            sameOrigin && (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/')),
          handler: 'NetworkOnly',
        },
        {
          urlPattern: /^https:\/\/image\.tmdb\.org\/.*/i,
          handler: 'StaleWhileRevalidate',
          options: {
            cacheName: 'tmdb-images',
            expiration: {
              maxEntries: 100,
              maxAgeSeconds: 60 * 60 * 48,
            },
            cacheableResponse: {
              statuses: [0, 200],
            },
            fetchOptions: {
              credentials: 'omit',
            },
          },
        },
        {
          urlPattern: /^https:\/\/images\.igdb\.com\/.*/i,
          handler: 'StaleWhileRevalidate',
          options: {
            cacheName: 'igdb-images',
            expiration: {
              maxEntries: 100,
              maxAgeSeconds: 60 * 60 * 48,
            },
            cacheableResponse: {
              statuses: [0, 200],
            },
            fetchOptions: {
              credentials: 'omit',
            },
          },
        },
        {
          urlPattern: /^https:\/\/media\.rawg\.io\/.*/i,
          handler: 'StaleWhileRevalidate',
          options: {
            cacheName: 'rawg-images',
            expiration: {
              maxEntries: 100,
              maxAgeSeconds: 60 * 60 * 48,
            },
            cacheableResponse: {
              statuses: [0, 200],
            },
            fetchOptions: {
              credentials: 'omit',
            },
          },
        },
        {
          urlPattern: /^https:\/\/books\.google\.com\/.*/i,
          handler: 'StaleWhileRevalidate',
          options: {
            cacheName: 'google-books-images',
            expiration: {
              maxEntries: 100,
              maxAgeSeconds: 60 * 60 * 48,
            },
            cacheableResponse: {
              statuses: [0, 200],
            },
            fetchOptions: {
              credentials: 'omit',
            },
          },
        },
        {
          urlPattern: /^https:\/\/covers\.openlibrary\.org\/.*/i,
          handler: 'StaleWhileRevalidate',
          options: {
            cacheName: 'openlibrary-images',
            expiration: {
              maxEntries: 100,
              maxAgeSeconds: 60 * 60 * 48,
            },
            cacheableResponse: {
              statuses: [0, 200],
            },
            fetchOptions: {
              credentials: 'omit',
            },
          },
        },
      ],
    },
  })(nextConfig);

  return pwaConfig;
};

export default configureNext;
