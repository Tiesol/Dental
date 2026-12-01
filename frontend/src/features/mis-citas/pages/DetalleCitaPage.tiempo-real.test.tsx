import { screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { TiempoRealProvider } from '@/features/tiempo-real';
import { citaDePrueba } from '@/test/factories';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { esperar, simularTiempoReal } from '@/test/tiempo-real';
import { renderWithProviders } from '@/test/utils';
import { DetalleCitaPage } from './DetalleCitaPage';

function renderDetalle() {
  const sim = simularTiempoReal();
  server.use(
    sim.handler,
    http.get(`${API}/appointments/c1`, () => HttpResponse.json(citaDePrueba())),
  );
  renderWithProviders(
    <TiempoRealProvider>
      <Routes>
        <Route path="/mis-citas/:id" element={<DetalleCitaPage />} />
      </Routes>
    </TiempoRealProvider>,
    { conSesion: true, route: '/mis-citas/c1' },
  );
  return sim;
}

describe('DetalleCitaPage: tiempo real', () => {
  it('muestra el estado nuevo de la cita abierta apenas llega el aviso', async () => {
    const sim = renderDetalle();
    expect(await screen.findByTestId('estado-cita')).toHaveTextContent('PENDIENTE');
    await waitFor(() => expect(sim.conectados()).toBe(1));

    sim.enviarCita({
      cambio: 'ESTADO',
      propia: false,
      cita: citaDePrueba({ estado: 'CONFIRMADA' }),
    });

    await waitFor(() => expect(screen.getByTestId('estado-cita')).toHaveTextContent('CONFIRMADA'));
  });

  it('un aviso de otra cita no cambia la que está abierta', async () => {
    const sim = renderDetalle();
    await screen.findByTestId('estado-cita');
    await waitFor(() => expect(sim.conectados()).toBe(1));

    sim.enviarCita({
      cambio: 'ESTADO',
      propia: false,
      cita: citaDePrueba({ id: 'otra', estado: 'CANCELADA' }),
    });
    await esperar(100);

    expect(screen.getByTestId('estado-cita')).toHaveTextContent('PENDIENTE');
  });
});
