import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Resumen del año',
  description: 'Lo que has terminado este año en Kata, con una imagen para compartir.',
  openGraph: {
    title: 'Resumen del año | Kata',
    description: 'Lo que has terminado este año en Kata, con una imagen para compartir.',
  },
};

export default function YearSummaryLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
