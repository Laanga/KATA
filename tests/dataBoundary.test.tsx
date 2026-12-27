import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DataBoundary } from '@/components/DataBoundary';
import { useMediaStore } from '@/lib/store';

vi.mock('next/navigation', () => ({ usePathname: () => '/library' }));
const { refreshItems } = useMediaStore.getState();
afterEach(() => useMediaStore.setState({ error: null, isInitialized: false, refreshItems }));

describe('al recuperar la conexión', () => {
  it('reintenta la carga solo si había fallado', () => {
    const refresh = vi.fn().mockResolvedValue(undefined);
    useMediaStore.setState({ error: null, isInitialized: true, refreshItems: refresh });
    render(<DataBoundary>contenido</DataBoundary>);
    window.dispatchEvent(new Event('online'));
    expect(refresh).not.toHaveBeenCalled();

    act(() => useMediaStore.setState({ error: 'Sin conexión' }));
    expect(screen.getByRole('alert')).toBeTruthy();
    window.dispatchEvent(new Event('online'));
    expect(refresh).toHaveBeenCalledOnce();
  });
});
