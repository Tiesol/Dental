import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { odontogramaDePrueba } from '@/test/factories';
import { elegirOpcion, renderWithProviders } from '@/test/utils';
import { HistorialOdontogramas } from './HistorialOdontogramas';

const RECIENTE = odontogramaDePrueba({
  id: 'o2',
  appointmentId: 'c2',
  fecha: '2026-10-05T13:00:00.000Z',
  hallazgos: [{ pieza: 16, superficie: 'OCLUSAL', tipo: 'OBTURACION' }],
});
const PASADO = odontogramaDePrueba({
  id: 'o1',
  appointmentId: 'c1',
  fecha: '2026-05-11T13:00:00.000Z',
  hallazgos: [{ pieza: 16, superficie: 'OCLUSAL', tipo: 'CARIES' }],
});

describe('HistorialOdontogramas', () => {
  it('sin odontogramas lo indica', () => {
    renderWithProviders(<HistorialOdontogramas historial={[]} citaId="c9" />);

    expect(
      screen.getByRole('heading', { name: 'Aún no hay odontogramas registrados' }),
    ).toBeInTheDocument();
  });

  it('muestra el más reciente y permite ver uno anterior', async () => {
    const user = userEvent.setup();
    renderWithProviders(<HistorialOdontogramas historial={[RECIENTE, PASADO]} citaId="c9" />);
    expect(screen.getByRole('img', { name: 'Pieza 16: Obturación oclusal' })).toBeInTheDocument();

    await elegirOpcion(
      user,
      screen.getByLabelText('Odontograma'),
      'lunes, 11 de mayo de 2026 · Dra. Laura Gómez',
    );

    expect(screen.getByRole('img', { name: 'Pieza 16: Caries oclusal' })).toBeInTheDocument();
  });

  it('marca el odontograma de la cita abierta', async () => {
    const user = userEvent.setup();
    renderWithProviders(<HistorialOdontogramas historial={[RECIENTE, PASADO]} citaId="c2" />);

    await user.click(screen.getByLabelText('Odontograma'));

    expect(
      screen.getByRole('option', {
        name: 'lunes, 5 de octubre de 2026 · Dra. Laura Gómez (esta cita)',
      }),
    ).toBeInTheDocument();
  });

  it('lista los hallazgos del odontograma elegido en texto', () => {
    renderWithProviders(<HistorialOdontogramas historial={[RECIENTE]} citaId="c9" />);

    const tabla = screen.getByRole('table', { name: 'Hallazgos' });
    expect(tabla).toHaveTextContent('16');
    expect(tabla).toHaveTextContent('Obturación');
    expect(tabla).toHaveTextContent('Oclusal');
  });
});
