import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { StoreInitializer } from '@/components/StoreInitializer';
import { SmoothScroll } from '@/components/SmoothScroll';
import { PageTransition } from '@/components/PageTransition';
import { OnboardingProvider } from '@/components/OnboardingProvider';
import { DataBoundary } from '@/components/DataBoundary';
import { AuthProvider } from '@/components/AuthProvider';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import BottomNavigation from '@/components/layout/BottomNavigation';
import { Navbar } from '@/components/layout/Navbar';
import { Analytics } from '@vercel/analytics/next';

// Noto Sans JP variable servida desde el repositorio. La versión de Google declaraba 620
// @font-face (471 KB de CSS que bloqueaban el pintado) y hacía depender el build de su red.
// Las tres comparten familia y unicode-range: solo se descarga la que hace falta.
// Los argumentos deben ser literales: next/font los analiza al compilar.
const notoLatin = localFont({
  src: './fonts/noto-sans-jp-latin.woff2',
  variable: '--font-noto',
  weight: '300 700',
  display: 'swap',
  declarations: [
    { prop: 'font-family', value: "'Noto Sans JP'" },
    {
      prop: 'unicode-range',
      value:
        'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
    },
  ],
});
const notoLatinExt = localFont({
  src: './fonts/noto-sans-jp-latin-ext.woff2',
  variable: '--font-noto-ext',
  weight: '300 700',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: 'font-family', value: "'Noto Sans JP'" },
    {
      prop: 'unicode-range',
      value:
        'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF',
    },
  ],
});
// Solo 型 y 形, los kanji de la marca. Otros textos en japonés usan la fuente del sistema.
const notoKanji = localFont({
  src: './fonts/noto-sans-jp-kanji.woff2',
  variable: '--font-noto-kanji',
  weight: '300 700',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: 'font-family', value: "'Noto Sans JP'" },
    { prop: 'unicode-range', value: 'U+578B, U+5F62' },
  ],
});

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://kata.app'),
  title: {
    default: 'Kata (型) - Tu biblioteca personal de medios',
    template: '%s | Kata',
  },
  description:
    'Organiza, trackea y descubre películas, series, libros y videojuegos en un solo lugar. Tu biblioteca personal multimedia con datos reales de APIs profesionales.',
  keywords: [
    'biblioteca',
    'medios',
    'películas',
    'series',
    'libros',
    'videojuegos',
    'tracking',
    'organización',
    'kata',
  ],
  authors: [{ name: 'Kata' }],
  creator: 'Kata',
  publisher: 'Kata',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  openGraph: {
    type: 'website',
    locale: 'es_ES',
    url: '/',
    siteName: 'Kata',
    title: 'Kata (型) - Tu biblioteca personal de medios',
    description:
      'Organiza, trackea y descubre películas, series, libros y videojuegos en un solo lugar.',
    // TODO: Create og-image.png (1200x630) for social sharing
    // images: [
    //   {
    //     url: "/og-image.png",
    //     width: 1200,
    //     height: 630,
    //     alt: "Kata - Biblioteca personal de medios",
    //   },
    // ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kata (型) - Tu biblioteca personal de medios',
    description:
      'Organiza, trackea y descubre películas, series, libros y videojuegos en un solo lugar.',
    // TODO: Update images when og-image.png is created
    // images: ["/og-image.png"],
    creator: '@kata',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  icons: {
    icon: '/favicon.ico',
    shortcut: '/favicon.ico',
    apple: '/apple-touch-icon.png',
  },
  manifest: '/manifest.json',
};

export const viewport = {
  themeColor: '#10b981',
  width: 'device-width' as const,
  initialScale: 1,
  viewportFit: 'cover' as const,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${notoLatin.variable} ${notoLatinExt.variable} ${notoKanji.variable}`}
    >
      {/* Las consultas de la biblioteca van del navegador a Supabase: adelanta esa conexión. */}
      {supabaseUrl && (
        <head>
          <link rel="preconnect" href={new URL(supabaseUrl).origin} crossOrigin="anonymous" />
        </head>
      )}
      <body className="antialiased">
        <ErrorBoundary>
          <AuthProvider>
            <SmoothScroll>
              <StoreInitializer />
              <Navbar />
              <PageTransition>
                <OnboardingProvider>
                  <DataBoundary>{children}</DataBoundary>
                </OnboardingProvider>
              </PageTransition>
              <ToastProvider />
            </SmoothScroll>
            <BottomNavigation />
          </AuthProvider>
        </ErrorBoundary>
        <Analytics />
      </body>
    </html>
  );
}
