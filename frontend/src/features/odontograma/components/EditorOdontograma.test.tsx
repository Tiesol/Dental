import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import type { Hallazgo } from '@/api/types';
import { odontogramaDePrueba } from '@/test/factories';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { elegirOpcion, renderWithProviders } from '@/test/utils';
import { EditorOdontograma } from './EditorOdontograma';

const INICIAL: Hallazgo[] = [{ pieza: 16, superficie: 'OCLUSAL', tipo: 'OBTURACION' }];

function renderEditor(inicial: Hallazgo[] = INICIAL) {
  const enviados: unknown[] = [];
  server.use(
    http.put(`${API}/appointments/c1/odontogram`, async ({ request }) => {
      const cuerpo = (await request.json()) as { hallazgos: Hallazgo[] };
      enviados.push(cuerpo);
      return HttpResponse.json(odontogramaDePrueba({ hallazgos: cuerpo.hallazgos }));
    }),
  );
  const onGuardado = vi.fn();
  renderWithProviders(<EditorOdontograma citaId="c1" inicial={inicial} onGuardado={onGuardado} />);
  return { enviados, onGuardado, user: userEvent.setup() };
}

const tabla = () => screen.getByRole('table', { name: 'Hallazgos' });

describe('EditorOdontograma', () => {
  it('parte de los hallazgos recibidos', () => {
    renderEditor();

    expect(tabla()).toHaveTextContent('Obturación');
    expect(screen.getByRole('button', { name: 'Pieza 16: Obturación oclusal' })).toBeVisible();
  });

  it('agrega una caries en la superficie elegida de la pieza elegida', async () => {
    const { user } = renderEditor();

    await user.click(screen.getByRole('button', { name: 'Pieza 26: sana' }));
    await elegirOpcion(user, screen.getByLabelText('Hallazgo'), 'Caries');
    await elegirOpcion(user, screen.getByLabelText('Superficie'), 'Mesial');
    await user.click(screen.getByRole('button', { name: 'Agregar hallazgo' }));

    expect(screen.getByRole('button', { name: 'Pieza 26: Caries mesial' })).toBeInTheDocument();
  });

  it('un hallazgo de pieza completa no pide superficie', async () => {
    const { user } = renderEditor();
    await user.click(screen.getByRole('button', { name: 'Pieza 38: sana' }));

    await elegirOpcion(user, screen.getByLabelText('Hallazgo'), 'Ausente');

    expect(screen.queryByLabelText('Superficie')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Agregar hallazgo' }));
    expect(screen.getByRole('button', { name: 'Pieza 38: Ausente' })).toBeInTheDocument();
  });

  it('el sellante solo ofrece la superficie oclusal', async () => {
    const { user } = renderEditor();
    await user.click(screen.getByRole('button', { name: 'Pieza 46: sana' }));
    await elegirOpcion(user, screen.getByLabelText('Hallazgo'), 'Sellante');

    await user.click(screen.getByLabelText('Superficie'));

    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Oclusal']);
  });

  it('quita un hallazgo de la lista', async () => {
    const { user } = renderEditor();

    await user.click(
      within(tabla()).getByRole('button', { name: 'Quitar Obturación oclusal de la pieza 16' }),
    );

    expect(screen.getByRole('button', { name: 'Pieza 16: sana' })).toBeInTheDocument();
  });

  it('guarda la lista completa y lo confirma', async () => {
    const { user, enviados, onGuardado } = renderEditor();
    await user.click(screen.getByRole('button', { name: 'Pieza 11: sana' }));
    await elegirOpcion(user, screen.getByLabelText('Hallazgo'), 'Corona');
    await user.click(screen.getByRole('button', { name: 'Agregar hallazgo' }));

    await user.click(screen.getByRole('button', { name: 'Guardar odontograma' }));

    expect(await screen.findByText('Odontograma guardado.')).toBeInTheDocument();
    expect(enviados).toEqual([
      {
        hallazgos: [
          { pieza: 11, superficie: null, tipo: 'CORONA' },
          { pieza: 16, superficie: 'OCLUSAL', tipo: 'OBTURACION' },
        ],
      },
    ]);
    expect(onGuardado).toHaveBeenCalledTimes(1);
  });

  it('muestra el motivo si el backend lo rechaza', async () => {
    const { user } = renderEditor();
    server.use(
      http.put(`${API}/appointments/c1/odontogram`, () =>
        HttpResponse.json(
          {
            statusCode: 409,
            error: 'ODONTOGRAMA_FUERA_DE_ATENCION',
            message: 'El odontograma se registra durante la atención',
          },
          { status: 409 },
        ),
      ),
    );

    await user.click(screen.getByRole('button', { name: 'Guardar odontograma' }));

    expect(await screen.findByTestId('error-mensaje')).toHaveTextContent(
      'El odontograma se registra durante la atención',
    );
  });
});
