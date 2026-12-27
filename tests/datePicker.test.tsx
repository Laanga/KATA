import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DatePicker } from '@/components/ui/DatePicker';

const onChange = vi.fn();
function Field({ initial = '2024-03-31' }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  const [open, setOpen] = useState(true);
  return (
    <DatePicker
      label="Día"
      value={value}
      onChange={(day) => {
        onChange(day);
        setValue(day);
      }}
      min="1900-01-01"
      max="2024-05-15"
      open={open}
      onOpenChange={setOpen}
    />
  );
}
const press = (key: string, options = {}) =>
  fireEvent.keyDown(document.activeElement!, { key, ...options });
const focused = () => document.activeElement?.getAttribute('aria-label');

describe('DatePicker', () => {
  it('se abre en el día elegido y lo marca', () => {
    render(<Field />);
    expect(focused()).toBe('domingo, 31 de marzo de 2024');
    expect(document.activeElement).toHaveAttribute('aria-pressed', 'true');
    // Marzo de 2024 empieza en viernes: cuatro huecos antes del día 1
    const first = screen.getAllByRole('row')[1];
    expect([...first.children].map((cell) => cell.textContent)).toEqual([
      '',
      '',
      '',
      '',
      '1',
      '2',
      '3',
    ]);
  });

  it('no se rompe al cerrarse si el navegador devuelve una promesa al desplazar', () => {
    const scroll = vi.fn(() => Promise.resolve());
    HTMLElement.prototype.scrollIntoView = scroll as never;
    render(<Field />);
    expect(scroll).toHaveBeenCalled();
    press('Escape');
    expect(screen.queryByRole('grid')).toBeNull();
    HTMLElement.prototype.scrollIntoView = undefined as never;
  });

  it('se recorre con el teclado, sin inventar días ni pasar de los límites', () => {
    render(<Field />);
    press('PageUp');
    expect(focused()).toBe('jueves, 29 de febrero de 2024');
    press('ArrowDown');
    expect(focused()).toBe('jueves, 7 de marzo de 2024');
    press('Home');
    expect(focused()).toBe('lunes, 4 de marzo de 2024');
    press('PageDown', { shiftKey: true });
    expect(focused()).toBe('miércoles, 15 de mayo de 2024');
    press('ArrowRight');
    expect(focused()).toBe('miércoles, 15 de mayo de 2024');
  });

  it('no deja elegir el futuro ni avanzar más allá', () => {
    render(<Field initial="2024-05-10" />);
    expect(screen.getByRole('button', { name: 'jueves, 16 de mayo de 2024' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Mes siguiente' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Mes anterior' }));
    expect(screen.getByRole('grid', { name: 'abril de 2024' })).toBeInTheDocument();
  });

  it('Escape cierra solo el calendario y no cambia nada', () => {
    onChange.mockClear();
    const outside = vi.fn();
    render(
      <div onKeyDown={outside}>
        <Field />
      </div>,
    );
    press('Escape');
    expect(outside).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole('grid')).toBeNull();
    expect(focused()).toBe('Día: domingo, 31 de marzo de 2024');
  });
});
