import { act, render, screen } from '@testing-library/react';
import toast from 'react-hot-toast';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Modal } from '@/components/ui/Modal';
import { ToastProvider } from '@/components/ui/ToastProvider';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= vi.fn();
  HTMLDialogElement.prototype.close ??= vi.fn();
  window.matchMedia ??= vi.fn().mockReturnValue({ matches: false }) as never;
});

const view = (first: boolean, second: boolean) => (
  <>
    <ToastProvider />
    <Modal isOpen={first} onClose={() => {}} title="Primero">
      uno
    </Modal>
    <Modal isOpen={second} onClose={() => {}} title="Segundo">
      dos
    </Modal>
  </>
);
const dialogOf = (text: string) =>
  screen.getByText(text).closest('dialog')?.querySelector('h2')?.textContent;

describe('avisos con diálogos abiertos', () => {
  it('se muestran dentro del diálogo más reciente y vuelven a la página al cerrarlo', () => {
    const { rerender } = render(view(true, false));
    act(() => void toast.error('No se pudo guardar'));
    expect(dialogOf('No se pudo guardar')).toBe('Primero');

    rerender(view(true, true));
    expect(dialogOf('No se pudo guardar')).toBe('Segundo');

    rerender(view(true, false));
    expect(dialogOf('No se pudo guardar')).toBe('Primero');

    rerender(view(false, false));
    expect(dialogOf('No se pudo guardar')).toBeUndefined();
    expect(document.body.contains(screen.getByText('No se pudo guardar'))).toBe(true);
  });
});
