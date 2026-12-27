import Link from 'next/link';
import { SiteFooter } from './SiteFooter';

/** Página de texto pública: ayuda, privacidad y términos. */
export function InfoPage({
  title,
  intro,
  updated,
  children,
}: {
  title: string;
  intro: string;
  updated?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-white/10 px-4 sm:px-6">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between">
          <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-lg font-semibold">
            <span aria-hidden="true" className="text-2xl text-emerald-400">
              型
            </span>
            Kata
          </Link>
          <Link
            href="/home"
            prefetch={false}
            className="inline-flex min-h-11 items-center text-sm text-[var(--text-secondary)] hover:text-white"
          >
            Ir a mi biblioteca
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <h1 className="kata-title-page">{title}</h1>
        <p className="kata-copy mt-3">{intro}</p>
        {updated && (
          <p className="mt-2 text-sm text-[var(--text-tertiary)]">Actualizado el {updated}</p>
        )}
        <div className="mt-10 space-y-10">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}

export function InfoSection({
  id,
  title,
  children,
}: {
  id?: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="kata-prose scroll-mt-8">
      <h2 className="kata-title-section">{title}</h2>
      {children}
    </section>
  );
}
