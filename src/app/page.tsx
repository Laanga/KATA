import { ArrowRight, BookOpen, Film, Gamepad2, Tv } from 'lucide-react';
import { AssistantPreview, LibraryPreview } from '@/components/landing/LibraryPreview';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { ButtonLink } from '@/components/ui/Button';
import { ParticleBackground } from '@/components/ui/ParticleBackground';
import { mcpPublic } from '@/lib/mcp/config';

const FORMATS = [
  { Icon: BookOpen, label: 'Libros', color: 'var(--color-book)' },
  { Icon: Film, label: 'Películas', color: 'var(--color-movie)' },
  { Icon: Tv, label: 'Series', color: 'var(--color-series)' },
  { Icon: Gamepad2, label: 'Videojuegos', color: 'var(--color-game)' },
];

const FEATURES = [
  {
    title: 'Encuéntralo y guárdalo',
    text: 'Un solo buscador para los cuatro formatos. La portada, el año y los géneros se rellenan solos.',
  },
  {
    title: 'Recuerda qué te pareció',
    text: 'Marca lo que tienes pendiente, en curso o terminado. Ponle nota y escribe una reseña para ti.',
  },
  {
    title: 'Elige lo siguiente',
    text: 'Mira los próximos estrenos y sugerencias basadas en los géneros que mejor puntúas.',
  },
];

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
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between">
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
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-20 pt-28 sm:px-6 sm:pt-32 lg:min-h-[100svh] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16 lg:pb-12 lg:pt-24">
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
            <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-[var(--text-secondary)] lg:mx-0">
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

        {assistants && (
          <section id="asistentes" className="scroll-mt-16 border-t border-white/10">
            <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-2 lg:gap-16">
              <div>
                <h2 className="text-3xl font-bold leading-tight tracking-tight text-balance sm:text-4xl">
                  Tu asistente ya sabe qué te gusta
                </h2>
                <p className="kata-copy mt-4 max-w-lg">
                  Conecta Kata con Claude o ChatGPT y pídele qué ver, leer o jugar. Recomienda con
                  tus notas delante y guarda en tu biblioteca lo que te convenza.
                </p>
                <p className="kata-copy mt-3 max-w-lg">
                  Tú le das permiso y se lo quitas cuando quieras. No puede borrar nada.
                </p>
                <ButtonLink href="/ayuda/conectar" variant="secondary" size="lg" className="mt-7">
                  Cómo conectarlo
                  <ArrowRight size={18} aria-hidden="true" />
                </ButtonLink>
              </div>
              <AssistantPreview />
            </div>
          </section>
        )}

        <section className="border-t border-white/10">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
            <h2 className="max-w-2xl text-3xl font-bold leading-tight tracking-tight text-balance sm:text-4xl">
              Cuatro formatos, una misma costumbre
            </h2>
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-3">
              {FORMATS.map(({ Icon, label, color }) => (
                <li key={label} className="flex items-center gap-2 text-[var(--text-secondary)]">
                  <Icon size={20} aria-hidden="true" style={{ color }} />
                  {label}
                </li>
              ))}
            </ul>
            <div className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
              {FEATURES.map(({ title, text }) => (
                <div key={title} className="border-t border-white/20 pt-5">
                  <h3 className="kata-title-dialog">{title}</h3>
                  <p className="kata-copy mt-2">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-white/10 px-4 py-20 text-center sm:px-6 sm:py-28">
          <h2 className="mx-auto max-w-2xl text-3xl font-bold leading-tight tracking-tight text-balance sm:text-4xl">
            Empieza por lo último que te gustó
          </h2>
          <p className="kata-copy mx-auto mt-4 max-w-md">
            Tu biblioteca es privada y te la puedes llevar cuando quieras.
          </p>
          <ButtonLink size="lg" variant="primary" href="/signup" className="mt-8">
            Crear mi biblioteca
            <ArrowRight size={18} aria-hidden="true" />
          </ButtonLink>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
