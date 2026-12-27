import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import LandingPage from '@/app/page';
import { EpisodeDemo } from '@/components/landing/EpisodeDemo';
import { NextDemo } from '@/components/landing/NextDemo';
import { TitleFile } from '@/components/landing/TitleFile';

vi.mock('@/components/ui/ParticleBackground', () => ({ ParticleBackground: () => null }));
afterEach(() => vi.unstubAllEnvs());
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

describe('portada', () => {
  it('suma episodios, pasa de temporada y deshace', () => {
    render(<EpisodeDemo />);
    expect(screen.queryByRole('button', { name: 'Deshacer' })).toBeNull();
    for (let i = 0; i < 5; i += 1) press('+1 episodio');
    expect(screen.getByText('T2 · Episodio 10 de 10')).toBeTruthy();
    press('+1 episodio');
    expect(screen.getByText('T3 · Episodio 1 de 10')).toBeTruthy();
    press('Deshacer');
    expect(screen.getByText('T2 · Episodio 10 de 10')).toBeTruthy();
  });

  it('cambia la ficha al tocar otra portada', () => {
    render(<TitleFile />);
    expect(screen.getByText('1 h 48 min')).toBeTruthy();
    press('Hollow Knight, juego');
    expect(screen.getByText('16 horas')).toBeTruthy();
    expect(screen.queryByText('Dónde ver en España')).toBeNull();
  });

  it('propone otro pendiente', () => {
    render(<NextDemo />);
    press('Otro');
    expect(screen.getByText('Whiplash')).toBeTruthy();
  });

  it('solo presenta los asistentes si están abiertos al público', () => {
    vi.stubEnv('KATA_MCP', 'off');
    const { unmount } = render(<LandingPage />);
    expect(screen.queryByText('Habla con tu biblioteca')).toBeNull();
    unmount();
    vi.stubEnv('KATA_MCP', 'on');
    render(<LandingPage />);
    expect(screen.getByText('Habla con tu biblioteca')).toBeTruthy();
  });
});
