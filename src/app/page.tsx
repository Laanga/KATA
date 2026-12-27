import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import { AssistantChat } from '@/components/landing/AssistantChat';
import { GOOGLE_BOOKS, IGDB } from '@/components/landing/covers';
import { CoverWall } from '@/components/landing/CoverWall';
import { EpisodeDemo } from '@/components/landing/EpisodeDemo';
import { LibraryPreview } from '@/components/landing/LibraryPreview';
import { NextDemo } from '@/components/landing/NextDemo';
import { SearchFan } from '@/components/landing/SearchFan';
import { TitleFile } from '@/components/landing/TitleFile';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { MediaCover } from '@/components/media/MediaCover';
import { ButtonLink } from '@/components/ui/Button';
import { ParticleBackground } from '@/components/ui/ParticleBackground';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { mcpPublic } from '@/lib/mcp/config';
import { progressLabel, progressPercent } from '@/lib/utils/progress';
import type { MediaProgress, MediaType } from '@/types/media';

const OTHER_PROGRESS = [
  {
    type: 'BOOK',
    title: 'Proyecto Hail Mary',
    cover: `${GOOGLE_BOOKS}TunBEQAAQBAJ`,
    progress: { current: 312, total: 544 },
    text: 'En los libros apuntas la página.',
  },
  {
    type: 'GAME',
    title: 'Hollow Knight',
    cover: `${IGDB}/cobfzp.jpg`,
    progress: { current: 12, total: 37 },
    text: 'En los juegos, las horas que llevas.',
  },
] satisfies {
  type: MediaType;
  title: string;
  cover: string;
  progress: MediaProgress;
  text: string;
}[];

function Intro({ title, text, centered }: { title: string; text: string; centered?: boolean }) {
  return (
    <div className={centered ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
      <h2 className="text-3xl font-bold leading-[1.1] tracking-tight text-balance sm:text-5xl">
        {title}
      </h2>
      <p className="mt-4 text-lg leading-relaxed text-pretty text-[var(--text-secondary)]">
        {text}
      </p>
    </div>
  );
}

export default function LandingPage() {
  const assistants = mcpPublic();
  return (
    <div className="landing-container relative min-h-screen w-full bg-black">
      <ParticleBackground />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-emerald-900/25 via-transparent to-transparent"
      />

      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-black/80 px-4 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex h-16 max-w-[87rem] items-center justify-between">
          <span className="flex items-center gap-2 text-lg font-bold">
            <span aria-hidden="true" className="text-2xl text-emerald-400">
              型
            </span>
            <span className="max-[359px]:sr-only">Kata</span>
          </span>
          <nav aria-label="Cuenta" className="flex items-center gap-1 sm:gap-3">
            <ButtonLink size="sm" variant="ghost" href="/login">
              Iniciar sesión
            </ButtonLink>
            <ButtonLink size="sm" variant="primary" href="/signup">
              Crear cuenta
            </ButtonLink>
          </nav>
        </div>
      </header>

      <main className="relative z-10">
        <section className="mx-auto grid max-w-[90rem] items-center gap-10 px-4 pb-20 pt-28 sm:px-6 sm:pt-32 lg:min-h-[100svh] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16 lg:pb-12 lg:pt-24">
          <div className="text-center lg:text-left">
            <span
              aria-hidden="true"
              lang="ja"
              className="kata-landing-kanji mb-5 hidden select-none font-bold leading-none lg:block"
            >
              型
            </span>
            <h1 className="text-4xl font-bold leading-[1.08] tracking-tight text-balance sm:text-5xl lg:text-6xl">
              Todo lo que lees, ves y juegas, en un solo sitio
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-[var(--text-secondary)]">
              Kata es tu biblioteca personal. Guarda lo que tienes pendiente, recuerda qué te
              pareció y decide qué viene después.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
              <ButtonLink size="lg" variant="primary" href="/signup">
                Crear mi biblioteca
                <ArrowRight size={18} aria-hidden="true" />
              </ButtonLink>
              {assistants && (
                <ButtonLink size="lg" variant="secondary" href="#asistentes">
                  Usarla con Claude o ChatGPT
                </ButtonLink>
              )}
            </div>
            <p className="mt-4 text-sm text-[var(--text-tertiary)]">Gratis y sin anuncios.</p>
          </div>
          <LibraryPreview />
        </section>

        <section className="border-t border-white/10">
          <div className="mx-auto max-w-[90rem] px-4 py-20 sm:px-6 sm:py-28">
            <Intro
              centered
              title="Busca Dune y sale todo Dune"
              text="Un solo buscador para libros, películas, series y juegos. La portada, el año y los géneros se rellenan solos."
            />
            <div className="mt-10">
              <SearchFan />
            </div>
          </div>
        </section>

        <section className="border-t border-white/10">
          <div className="mx-auto max-w-[90rem] px-4 py-20 sm:px-6 sm:py-28">
            <Intro
              title="¿Por qué episodio ibas?"
              text="Suma uno al terminarlo y Kata se acuerda por ti, aunque tardes tres meses en volver. Pruébalo."
            />
            <div className="mt-10">
              <EpisodeDemo />
            </div>
            <ul className="mt-4 grid gap-4 md:grid-cols-2">
              {OTHER_PROGRESS.map(({ type, title, cover, progress, text }) => (
                <li key={title} className="kata-panel flex items-center gap-5 p-4 sm:p-5">
                  <MediaCover
                    src={cover}
                    alt=""
                    width={80}
                    height={120}
                    className="h-30 w-20 shrink-0 rounded-[var(--kata-radius-control)] object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold">{title}</h3>
                    <p className="mt-1 text-sm">{progressLabel(type, progress)}</p>
                    <ProgressBar percent={progressPercent(progress)} className="mt-3" />
                    <p className="mt-3 text-sm text-[var(--text-secondary)]">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="border-t border-white/10">
          <div className="mx-auto max-w-[90rem] px-4 py-20 sm:px-6 sm:py-28">
            <Intro
              title="Cuánto dura, de qué va y dónde la ponen"
              text="Toca una portada y lo sabes antes de empezar. En películas y series, también en qué plataforma está en España."
            />
            <div className="mt-10">
              <TitleFile />
            </div>
          </div>
        </section>

        <section className="border-t border-white/10">
          <div className="mx-auto grid max-w-[90rem] gap-16 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-2 lg:gap-20">
            <div>
              <Intro
                title="¿Y ahora qué?"
                text="Cuando no sabes con qué seguir, Kata te propone uno de tus pendientes. Si no te apetece, pide otro."
              />
              <div className="mt-12">
                <NextDemo />
              </div>
            </div>
            <div>
              <Intro
                title="Tu año, en una imagen"
                text="Todo lo que has terminado, con tus mejores notas. Se crea en tu dispositivo y la compartes solo si quieres."
              />
              <Image
                src="/landing/resumen-2026.webp"
                alt="Ejemplo de resumen: 27 títulos terminados en 2026, con las portadas mejor valoradas"
                width={1200}
                height={675}
                sizes="(max-width: 1024px) 100vw, 540px"
                className="kata-media-surface mt-10 h-auto w-full"
              />
            </div>
          </div>
        </section>

        {assistants && (
          <section
            id="asistentes"
            className="relative isolate scroll-mt-16 overflow-clip border-t border-white/10"
          >
            <CoverWall />
            <div
              aria-hidden="true"
              className="absolute inset-0 -z-10 bg-black/40 lg:bg-transparent lg:bg-gradient-to-r lg:from-black/85 lg:via-black/50 lg:to-transparent"
            />
            <div className="mx-auto grid max-w-[90rem] gap-10 px-4 py-24 sm:px-6 sm:py-36 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16">
              <div className="self-start lg:sticky lg:top-32">
                <h2 className="text-5xl font-bold leading-[1.02] tracking-tight text-balance sm:text-6xl lg:text-7xl">
                  Habla con tu biblioteca
                </h2>
                <p className="mt-6 max-w-lg text-lg leading-relaxed text-pretty text-[var(--text-secondary)]">
                  Conecta Kata con Claude o ChatGPT. Recomienda con tus notas delante, apunta por
                  dónde vas y guarda lo que te convenza.
                </p>
                <p className="kata-copy mt-3 max-w-lg text-pretty">
                  Tú le das permiso y se lo quitas cuando quieras. No puede borrar nada.
                </p>
                <ButtonLink href="/ayuda/conectar" variant="secondary" size="lg" className="mt-7">
                  Cómo conectarlo
                  <ArrowRight size={18} aria-hidden="true" />
                </ButtonLink>
              </div>
              <AssistantChat />
            </div>
          </section>
        )}

        <section className="overflow-clip border-t border-white/10">
          <div className="mx-auto grid max-w-[90rem] items-center gap-12 px-4 pt-20 sm:px-6 sm:pt-28 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <div className="text-center md:pb-28 md:text-left">
              <h2 className="text-4xl font-bold leading-[1.08] tracking-tight text-balance sm:text-5xl lg:text-6xl">
                Empieza por lo último que te gustó
              </h2>
              <p className="mx-auto mt-5 max-w-md text-lg leading-relaxed text-pretty text-[var(--text-secondary)] md:mx-0">
                Tu biblioteca es privada y te la puedes llevar cuando quieras. En el móvil se
                instala como una aplicación más.
              </p>
              <ButtonLink size="lg" variant="primary" href="/signup" className="mt-8">
                Crear mi biblioteca
                <ArrowRight size={18} aria-hidden="true" />
              </ButtonLink>
              <p className="mt-4 text-sm text-[var(--text-tertiary)]">Gratis y sin anuncios.</p>
            </div>
            <div className="kata-landing-phone">
              <Image
                src="/landing/movil.webp"
                alt="Inicio de Kata en un móvil, con las series y los libros en curso"
                width={496}
                height={1048}
                sizes="(max-width: 768px) 70vw, 380px"
              />
            </div>
          </div>
        </section>
      </main>
      <SiteFooter wide />
    </div>
  );
}
