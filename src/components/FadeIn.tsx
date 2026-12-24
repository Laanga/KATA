import type { CSSProperties } from 'react';
import { cn } from '@/lib/utils/cn';

interface FadeInProps {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  direction?: 'up' | 'down' | 'left' | 'right' | 'none';
  className?: string;
}

const OFFSETS = {
  up: ['0', '30px'],
  down: ['0', '-30px'],
  left: ['30px', '0'],
  right: ['-30px', '0'],
  none: ['0', '0'],
};

/** Aparición al montar, en CSS (`kata-fade-in` en globals.css): no necesita JavaScript. */
export function FadeIn({
  children,
  delay = 0,
  duration = 0.6,
  direction = 'up',
  className,
}: FadeInProps) {
  const [x, y] = OFFSETS[direction];
  return (
    <div
      className={cn('kata-fade-in', className)}
      style={
        {
          '--fade-x': x,
          '--fade-y': y,
          animationDuration: `${duration}s`,
          animationDelay: `${delay}s`,
        } as CSSProperties
      }
    >
      {children}
    </div>
  );
}
