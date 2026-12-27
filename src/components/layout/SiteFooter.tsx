import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@/lib/utils/cn';

const LINKS = [
  { href: '/ayuda', label: 'Ayuda' },
  { href: '/privacidad', label: 'Privacidad' },
  { href: '/terminos', label: 'Términos' },
];

export function SiteLinks({ className }: { className?: string }) {
  return (
    <nav aria-label="Información" className={cn('flex flex-wrap gap-x-5', className)}>
      {LINKS.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          className="inline-flex min-h-11 items-center text-sm text-[var(--text-secondary)] underline-offset-4 hover:text-white hover:underline"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

/** Atribución de los catálogos. La de TMDB, con su logotipo, la exigen sus condiciones. */
export function Credits() {
  return (
    <div className="space-y-2 text-xs leading-relaxed text-[var(--text-tertiary)]">
      <a
        href="https://www.themoviedb.org"
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-h-6 items-center"
      >
        <Image
          src="/tmdb.svg"
          alt="The Movie Database (TMDB)"
          width={108}
          height={14}
          unoptimized
        />
      </a>
      <p lang="en">
        This website uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise
        approved by TMDB.
      </p>
      <p>Juegos: IGDB. Libros: Google Books y Open Library.</p>
    </div>
  );
}

/** `wide` lo alinea con el contenido de la portada. */
export function SiteFooter({ wide }: { wide?: boolean }) {
  return (
    <footer className="relative z-10 border-t border-white/10 px-4 py-10 sm:px-6">
      <div
        className={cn(
          'mx-auto flex flex-col gap-6 md:flex-row md:items-start md:justify-between',
          wide ? 'max-w-[87rem]' : 'max-w-6xl',
        )}
      >
        <div>
          <Link href="/" className="inline-flex items-center gap-2 text-lg font-semibold">
            <span aria-hidden="true" className="text-2xl text-emerald-400">
              型
            </span>
            Kata
          </Link>
          <SiteLinks className="mt-2" />
        </div>
        <div className="max-w-md">
          <Credits />
        </div>
      </div>
    </footer>
  );
}
