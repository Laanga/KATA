'use client';
import { Button } from '@/components/ui/Button';
import { ButtonLink } from '@/components/ui/Button';

import { Home, ArrowLeft, Search } from 'lucide-react';
import { FadeIn } from '@/components/FadeIn';

export default function NotFound() {
  return (
    <div className="min-h-screen relative overflow-hidden flex items-center justify-center">
      {/* Background */}
      <div className="absolute inset-0 bg-black">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-emerald-900/10 via-black to-black" />
        <div
          className="absolute inset-0 opacity-[0.02]"
          style={{
            backgroundImage: `linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px),
                              linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)`,
            backgroundSize: '60px 60px',
          }}
        />
      </div>

      {/* Decorative circles */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl" />
      <div className="absolute bottom-1/4 right-1/4 w-64 h-64 bg-emerald-500/5 rounded-full blur-3xl" />

      {/* Content */}
      <div className="relative z-10 text-center px-4">
        {/* Kanji 404 */}
        <div className="mb-8">
          <span
            className="kata-404 inline-block text-[12rem] md:text-[16rem] font-bold leading-none select-none"
            style={{
              background:
                'linear-gradient(180deg, rgba(16, 185, 129, 0.3) 0%, rgba(16, 185, 129, 0.1) 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              textShadow: '0 0 80px rgba(16, 185, 129, 0.3)',
            }}
          >
            404
          </span>
        </div>

        {/* Text */}
        <FadeIn className="mb-10" delay={0.3} duration={0.8}>
          <h1 className="kata-title-page mb-4">Página no encontrada</h1>
          <p className="text-[var(--text-secondary)] text-lg max-w-md mx-auto">
            El contenido que buscas no existe o ha sido movido a otro lugar
          </p>
        </FadeIn>

        {/* Buttons */}
        <FadeIn delay={0.6} className="flex flex-col sm:flex-row gap-4 justify-center items-center">
          <ButtonLink size="lg" variant="primary" href="/">
            <Home size={18} />
            Ir al inicio
          </ButtonLink>

          <Button variant="secondary" size="lg" onClick={() => window.history.back()}>
            <ArrowLeft size={18} />
            Volver atrás
          </Button>

          <ButtonLink size="lg" variant="secondary" href="/library">
            <Search size={18} />
            Explorar biblioteca
          </ButtonLink>
        </FadeIn>

        {/* Fun message */}
        <p className="mt-12 text-sm text-[var(--text-tertiary)]">
          <span className="text-emerald-400">型</span> Parece que te has perdido en el dojo...
        </p>
      </div>

      {/* Decorative bottom line */}
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-emerald-500/30 to-transparent" />
    </div>
  );
}
