import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Finding } from '@/api/types';
import { OdontogramaGrafico } from './OdontogramaGrafico';

const FINDINGS: Finding[] = [
  { pieza: 16, superficie: 'OCLUSAL', tipo: 'CARIES' },
  { pieza: 38, superficie: null, tipo: 'AUSENTE' },
];

describe('OdontogramaGrafico', () => {
  it('muestra las 32 piezas, cada una con la descripción de sus hallazgos', () => {
    render(<OdontogramaGrafico findings={FINDINGS} />);

    expect(screen.getAllByRole('img')).toHaveLength(32);
    expect(screen.getByRole('img', { name: 'Pieza 16: Caries oclusal' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Pieza 38: Ausente' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Pieza 11: sana' })).toBeInTheDocument();
  });

  it('para editar, cada pieza es un botón que indica cuál está elegida', async () => {
    const onSelectTooth = vi.fn();
    const user = userEvent.setup();
    render(
      <OdontogramaGrafico findings={FINDINGS} selectedTooth={16} onSelectTooth={onSelectTooth} />,
    );

    await user.click(screen.getByRole('button', { name: 'Pieza 38: Ausente' }));

    expect(onSelectTooth).toHaveBeenCalledWith(38);
    expect(screen.getByRole('button', { name: 'Pieza 16: Caries oclusal' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getAllByRole('button')).toHaveLength(32);
  });
});
