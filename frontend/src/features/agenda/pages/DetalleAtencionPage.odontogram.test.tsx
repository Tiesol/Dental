import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { AppointmentResponse, Finding, OdontogramResponse } from '@/api/types';
import { testAppointment, testOdontogram, testUser } from '@/test/factories';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { renderWithProviders } from '@/test/utils';
import { DetalleAtencionPage } from './DetalleAtencionPage';

const ANTERIOR = testOdontogram({
  id: 'o0',
  appointmentId: 'c0',
  fecha: '2026-10-05T13:00:00.000Z',
  hallazgos: [{ pieza: 26, superficie: 'MESIAL', tipo: 'CARIES' }],
});

function renderPage(cita: Partial<AppointmentResponse>, initialHistory = [ANTERIOR]) {
  let history: OdontogramResponse[] = initialHistory;
  const saved: unknown[] = [];
  server.use(
    http.get(`${API}/auth/me`, () =>
      HttpResponse.json(testUser({ role: 'ODONTOLOGO', dentistId: 'd1' })),
    ),
    http.get(`${API}/appointments/c1`, () => HttpResponse.json(testAppointment(cita))),
    http.get(`${API}/appointments/c1/odontograms`, () => HttpResponse.json(history)),
    http.put(`${API}/appointments/c1/odontogram`, async ({ request }) => {
      const { hallazgos } = (await request.json()) as { hallazgos: Finding[] };
      saved.push(hallazgos);
      const current = testOdontogram({ id: 'o1', appointmentId: 'c1', hallazgos });
      history = [current, ...history.filter((o) => o.appointmentId !== 'c1')];
      return HttpResponse.json(current);
    }),
  );
  renderWithProviders(
    <Routes>
      <Route path="/agenda/:id" element={<DetalleAtencionPage />} />
    </Routes>,
    { route: '/agenda/c1', withSession: true },
  );
  return { saved };
}

// La cita y el historial llegan en dos pedidos: se espera cada uno por separado.
async function waitForOdontogram() {
  await screen.findByTestId('estado-cita');
  await screen.findByRole('heading', { name: /^Odontograma|^Historial|^Aún no hay/ });
}

describe('DetalleAtencionPage: odontograma', () => {
  it('durante la atención el editor parte del último odontograma del paciente', async () => {
    renderPage({ estado: 'EN_ATENCION' });
    await waitForOdontogram();

    expect(
      await screen.findByRole('button', { name: 'Pieza 26: Caries mesial' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar odontograma' })).toBeInTheDocument();
  });

  it('al guardar, el odontograma de la cita pasa al historial', async () => {
    const { saved } = renderPage({ estado: 'EN_ATENCION' });
    const user = userEvent.setup();
    await waitForOdontogram();
    await screen.findByRole('button', { name: 'Pieza 26: Caries mesial' });

    await user.click(screen.getByRole('button', { name: 'Guardar odontograma' }));

    expect(await screen.findByText('Odontograma guardado.')).toBeInTheDocument();
    expect(saved).toEqual([[{ pieza: 26, superficie: 'MESIAL', tipo: 'CARIES' }]]);
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: 'Historial de odontogramas' }),
      ).toBeInTheDocument(),
    );
  });

  it('sin odontogramas previos el editor parte de una boca sana', async () => {
    renderPage({ estado: 'EN_ATENCION' }, []);
    await waitForOdontogram();

    expect(await screen.findByRole('button', { name: 'Pieza 11: sana' })).toBeInTheDocument();
  });

  it('fuera de la atención solo muestra el historial, sin editar', async () => {
    renderPage({ estado: 'CONFIRMADA' });
    await waitForOdontogram();

    expect(await screen.findByRole('img', { name: 'Pieza 26: Caries mesial' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar odontograma' })).not.toBeInTheDocument();
  });
});
