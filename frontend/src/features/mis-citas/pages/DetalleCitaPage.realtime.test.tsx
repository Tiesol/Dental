import { screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { RealtimeProvider } from '@/features/tiempo-real';
import { testAppointment } from '@/test/factories';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { wait, simulateRealtime } from '@/test/realtime';
import { renderWithProviders } from '@/test/utils';
import { DetalleCitaPage } from './DetalleCitaPage';

function renderDetail() {
  const sim = simulateRealtime();
  server.use(
    sim.handler,
    http.get(`${API}/appointments/c1`, () => HttpResponse.json(testAppointment())),
  );
  renderWithProviders(
    <RealtimeProvider>
      <Routes>
        <Route path="/mis-citas/:id" element={<DetalleCitaPage />} />
      </Routes>
    </RealtimeProvider>,
    { withSession: true, route: '/mis-citas/c1' },
  );
  return sim;
}

describe('DetalleCitaPage: tiempo real', () => {
  it('muestra el estado nuevo de la cita abierta apenas llega el aviso', async () => {
    const sim = renderDetail();
    expect(await screen.findByTestId('estado-cita')).toHaveTextContent('PENDIENTE');
    await waitFor(() => expect(sim.connected()).toBe(1));

    sim.sendAppointment({
      cambio: 'ESTADO',
      propia: false,
      cita: testAppointment({ estado: 'CONFIRMADA' }),
    });

    await waitFor(() => expect(screen.getByTestId('estado-cita')).toHaveTextContent('CONFIRMADA'));
  });

  it('un aviso de otra cita no cambia la que está abierta', async () => {
    const sim = renderDetail();
    await screen.findByTestId('estado-cita');
    await waitFor(() => expect(sim.connected()).toBe(1));

    sim.sendAppointment({
      cambio: 'ESTADO',
      propia: false,
      cita: testAppointment({ id: 'otra', estado: 'CANCELADA' }),
    });
    await wait(100);

    expect(screen.getByTestId('estado-cita')).toHaveTextContent('PENDIENTE');
  });
});
