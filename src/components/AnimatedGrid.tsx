'use client';

import { useLayoutEffect, useRef } from 'react';
import { cn } from '@/lib/utils/cn';

const MAX_ANIMATED_ITEMS = 24;

interface AnimatedGridProps {
  children: React.ReactNode;
  className?: string;
  staggerDelay?: number;
  animateOnMount?: boolean;
}

/**
 * Grid with stagger animation
 * Children fade in with cascading effect
 */
export function AnimatedGrid({
  children,
  className,
  staggerDelay = 0.05,
  animateOnMount = true,
}: AnimatedGridProps) {
  const gridRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!animateOnMount || !gridRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // Solo las primeras filas, que son las visibles al entrar: con bibliotecas grandes el
    // escalonado dejaba cientos de tarjetas invisibles durante segundos.
    const animations = Array.from(gridRef.current.children)
      .slice(0, MAX_ANIMATED_ITEMS)
      .map((element, index) =>
        element.animate(
          [
            { opacity: 0, transform: 'translateY(30px) scale(0.95)' },
            { opacity: 1, transform: 'none' },
          ],
          {
            duration: 600,
            delay: 100 + index * staggerDelay * 1000,
            easing: 'cubic-bezier(0.215, 0.61, 0.355, 1)',
            fill: 'backwards',
          },
        ),
      );
    return () => animations.forEach((animation) => animation.cancel());
  }, [animateOnMount, staggerDelay]);

  return (
    <div
      ref={gridRef}
      className={cn(
        'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4 lg:gap-6',
        className,
      )}
    >
      {children}
    </div>
  );
}
