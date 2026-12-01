import { screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { testAppointment, testOdontogram } from '@/test/factories';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { renderWithProviders } from '@/test/utils';
import { DetalleCitaPage } from './DetalleCitaPage';

describe('DetalleCitaPage: odontograma', () => {
  it('el paciente ve su odontograma de solo lectura', async () => {
    server.use(
      http.get(`${API}/appointments/c1`, () =>
        HttpResponse.json(testAppointment({ estado: 'FINALIZADA' })),
      ),
      http.get(`${API}/appointments/c1/odontograms`, () =>
        HttpResponse.json([
          testOdontogram({
            appointmentId: 'c1',
            hallazgos: [{ pieza: 16, superficie: 'OCLUSAL', tipo: 'OBTURACION' }],
          }),
        ]),
      ),
    );

    renderWithProviders(
      <Routes>
        <Route path="/mis-citas/:id" element={<DetalleCitaPage />} />
      </Routes>,
      { withSession: true, route: '/mis-citas/c1' },
    );

    expect(
      await screen.findByRole('img', { name: 'Pieza 16: Obturación oclusal' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar odontograma' })).not.toBeInTheDocument();
  });

  it('si el historial no carga, el detalle de la cita se sigue viendo', async () => {
    server.use(
      http.get(`${API}/appointments/c1`, () => HttpResponse.json(testAppointment())),
      http.get(`${API}/appointments/c1/odontograms`, () =>
        HttpResponse.json({ statusCode: 500, message: 'Error interno' }, { status: 500 }),
      ),
    );

    renderWithProviders(
      <Routes>
        <Route path="/mis-citas/:id" element={<DetalleCitaPage />} />
      </Routes>,
      { withSession: true, route: '/mis-citas/c1' },
    );

    expect(await screen.findByTestId('estado-cita')).toBeInTheDocument();
    expect(await screen.findByText(/No se pudo cargar el odontograma/)).toBeInTheDocument();
  });
});
