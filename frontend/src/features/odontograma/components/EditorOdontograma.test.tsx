import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import type { Finding } from '@/api/types';
import { testOdontogram } from '@/test/factories';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { chooseOption, renderWithProviders } from '@/test/utils';
import { EditorOdontograma } from './EditorOdontograma';

const INICIAL: Finding[] = [{ pieza: 16, superficie: 'OCLUSAL', tipo: 'OBTURACION' }];

function renderEditor(initial: Finding[] = INICIAL) {
  const sent: unknown[] = [];
  server.use(
    http.put(`${API}/appointments/c1/odontogram`, async ({ request }) => {
      const body = (await request.json()) as { hallazgos: Finding[] };
      sent.push(body);
      return HttpResponse.json(testOdontogram({ hallazgos: body.hallazgos }));
    }),
  );
  const onSaved = vi.fn();
  renderWithProviders(<EditorOdontograma appointmentId="c1" initial={initial} onSaved={onSaved} />);
  return { sent, onSaved, user: userEvent.setup() };
}

const table = () => screen.getByRole('table', { name: 'Hallazgos' });

describe('EditorOdontograma', () => {
  it('parte de los hallazgos recibidos', () => {
    renderEditor();

    expect(table()).toHaveTextContent('Obturación');
    expect(screen.getByRole('button', { name: 'Pieza 16: Obturación oclusal' })).toBeVisible();
  });

  it('agrega una caries en la superficie elegida de la pieza elegida', async () => {
    const { user } = renderEditor();

    await user.click(screen.getByRole('button', { name: 'Pieza 26: sana' }));
    await chooseOption(user, screen.getByLabelText('Hallazgo'), 'Caries');
    await chooseOption(user, screen.getByLabelText('Superficie'), 'Mesial');
    await user.click(screen.getByRole('button', { name: 'Agregar hallazgo' }));

    expect(screen.getByRole('button', { name: 'Pieza 26: Caries mesial' })).toBeInTheDocument();
  });

  it('un hallazgo de pieza completa no pide superficie', async () => {
    const { user } = renderEditor();
    await user.click(screen.getByRole('button', { name: 'Pieza 38: sana' }));

    await chooseOption(user, screen.getByLabelText('Hallazgo'), 'Ausente');

    expect(screen.queryByLabelText('Superficie')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Agregar hallazgo' }));
    expect(screen.getByRole('button', { name: 'Pieza 38: Ausente' })).toBeInTheDocument();
  });

  it('el sellante solo ofrece la superficie oclusal', async () => {
    const { user } = renderEditor();
    await user.click(screen.getByRole('button', { name: 'Pieza 46: sana' }));
    await chooseOption(user, screen.getByLabelText('Hallazgo'), 'Sellante');

    await user.click(screen.getByLabelText('Superficie'));

    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Oclusal']);
  });

  it('quita un hallazgo de la lista', async () => {
    const { user } = renderEditor();

    await user.click(
      within(table()).getByRole('button', { name: 'Quitar Obturación oclusal de la pieza 16' }),
    );

    expect(screen.getByRole('button', { name: 'Pieza 16: sana' })).toBeInTheDocument();
  });

  it('guarda la lista completa y lo confirma', async () => {
    const { user, sent, onSaved } = renderEditor();
    await user.click(screen.getByRole('button', { name: 'Pieza 11: sana' }));
    await chooseOption(user, screen.getByLabelText('Hallazgo'), 'Corona');
    await user.click(screen.getByRole('button', { name: 'Agregar hallazgo' }));

    await user.click(screen.getByRole('button', { name: 'Guardar odontograma' }));

    expect(await screen.findByText('Odontograma guardado.')).toBeInTheDocument();
    expect(sent).toEqual([
      {
        hallazgos: [
          { pieza: 11, superficie: null, tipo: 'CORONA' },
          { pieza: 16, superficie: 'OCLUSAL', tipo: 'OBTURACION' },
        ],
      },
    ]);
    expect(onSaved).toHaveBeenCalledTimes(1);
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
