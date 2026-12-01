import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Hallazgo } from '@/api/types';
import { OdontogramaGrafico } from './OdontogramaGrafico';

const HALLAZGOS: Hallazgo[] = [
  { pieza: 16, superficie: 'OCLUSAL', tipo: 'CARIES' },
  { pieza: 38, superficie: null, tipo: 'AUSENTE' },
];

describe('OdontogramaGrafico', () => {
  it('muestra las 32 piezas, cada una con la descripción de sus hallazgos', () => {
    render(<OdontogramaGrafico hallazgos={HALLAZGOS} />);

    expect(screen.getAllByRole('img')).toHaveLength(32);
    expect(screen.getByRole('img', { name: 'Pieza 16: Caries oclusal' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Pieza 38: Ausente' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Pieza 11: sana' })).toBeInTheDocument();
  });

  it('para editar, cada pieza es un botón que indica cuál está elegida', async () => {
    const onElegirPieza = vi.fn();
    const user = userEvent.setup();
    render(
      <OdontogramaGrafico hallazgos={HALLAZGOS} piezaElegida={16} onElegirPieza={onElegirPieza} />,
    );

    await user.click(screen.getByRole('button', { name: 'Pieza 38: Ausente' }));

    expect(onElegirPieza).toHaveBeenCalledWith(38);
    expect(screen.getByRole('button', { name: 'Pieza 16: Caries oclusal' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getAllByRole('button')).toHaveLength(32);
  });
});
