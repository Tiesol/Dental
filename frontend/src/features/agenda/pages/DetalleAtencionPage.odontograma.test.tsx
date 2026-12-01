import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { AppointmentResponse, Hallazgo, OdontogramaResponse } from '@/api/types';
import { citaDePrueba, odontogramaDePrueba, usuarioDePrueba } from '@/test/factories';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { renderWithProviders } from '@/test/utils';
import { DetalleAtencionPage } from './DetalleAtencionPage';

const ANTERIOR = odontogramaDePrueba({
  id: 'o0',
  appointmentId: 'c0',
  fecha: '2026-10-05T13:00:00.000Z',
  hallazgos: [{ pieza: 26, superficie: 'MESIAL', tipo: 'CARIES' }],
});

function renderPagina(cita: Partial<AppointmentResponse>, historialInicial = [ANTERIOR]) {
  let historial: OdontogramaResponse[] = historialInicial;
  const guardados: unknown[] = [];
  server.use(
    http.get(`${API}/auth/me`, () =>
      HttpResponse.json(usuarioDePrueba({ role: 'ODONTOLOGO', dentistId: 'd1' })),
    ),
    http.get(`${API}/appointments/c1`, () => HttpResponse.json(citaDePrueba(cita))),
    http.get(`${API}/appointments/c1/odontograms`, () => HttpResponse.json(historial)),
    http.put(`${API}/appointments/c1/odontogram`, async ({ request }) => {
      const { hallazgos } = (await request.json()) as { hallazgos: Hallazgo[] };
      guardados.push(hallazgos);
      const actual = odontogramaDePrueba({ id: 'o1', appointmentId: 'c1', hallazgos });
      historial = [actual, ...historial.filter((o) => o.appointmentId !== 'c1')];
      return HttpResponse.json(actual);
    }),
  );
  renderWithProviders(
    <Routes>
      <Route path="/agenda/:id" element={<DetalleAtencionPage />} />
    </Routes>,
    { route: '/agenda/c1', conSesion: true },
  );
  return { guardados };
}

// La cita y el historial llegan en dos pedidos: se espera cada uno por separado.
async function esperarOdontograma() {
  await screen.findByTestId('estado-cita');
  await screen.findByRole('heading', { name: /^Odontograma|^Historial|^Aún no hay/ });
}

describe('DetalleAtencionPage: odontograma', () => {
  it('durante la atención el editor parte del último odontograma del paciente', async () => {
    renderPagina({ estado: 'EN_ATENCION' });
    await esperarOdontograma();

    expect(
      await screen.findByRole('button', { name: 'Pieza 26: Caries mesial' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar odontograma' })).toBeInTheDocument();
  });

  it('al guardar, el odontograma de la cita pasa al historial', async () => {
    const { guardados } = renderPagina({ estado: 'EN_ATENCION' });
    const user = userEvent.setup();
    await esperarOdontograma();
    await screen.findByRole('button', { name: 'Pieza 26: Caries mesial' });

    await user.click(screen.getByRole('button', { name: 'Guardar odontograma' }));

    expect(await screen.findByText('Odontograma guardado.')).toBeInTheDocument();
    expect(guardados).toEqual([[{ pieza: 26, superficie: 'MESIAL', tipo: 'CARIES' }]]);
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: 'Historial de odontogramas' }),
      ).toBeInTheDocument(),
    );
  });

  it('sin odontogramas previos el editor parte de una boca sana', async () => {
    renderPagina({ estado: 'EN_ATENCION' }, []);
    await esperarOdontograma();

    expect(await screen.findByRole('button', { name: 'Pieza 11: sana' })).toBeInTheDocument();
  });

  it('fuera de la atención solo muestra el historial, sin editar', async () => {
    renderPagina({ estado: 'CONFIRMADA' });
    await esperarOdontograma();

    expect(await screen.findByRole('img', { name: 'Pieza 26: Caries mesial' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar odontograma' })).not.toBeInTheDocument();
  });
});
