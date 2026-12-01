import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import type { EstadoCita } from '@/api/types';
import { TiempoRealProvider } from '@/features/tiempo-real';
import { citaDePrueba, paginaDe } from '@/test/factories';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { simularTiempoReal } from '@/test/tiempo-real';
import { renderWithProviders } from '@/test/utils';
import { MisCitasPage } from './MisCitasPage';

describe('MisCitasPage: tiempo real', () => {
  it('cuando el ADMIN confirma la cita, la tabla muestra el estado nuevo sin recargar', async () => {
    let estado: EstadoCita = 'PENDIENTE';
    const sim = simularTiempoReal();
    server.use(
      sim.handler,
      http.get(`${API}/appointments/mine`, () =>
        HttpResponse.json(paginaDe([citaDePrueba({ estado })])),
      ),
    );
    renderWithProviders(
      <TiempoRealProvider>
        <MisCitasPage />
      </TiempoRealProvider>,
      { conSesion: true },
    );
    const fila = await screen.findByTestId('cita-c1');
    expect(within(fila).getByText('PENDIENTE')).toBeInTheDocument();
    await waitFor(() => expect(sim.conectados()).toBe(1));

    estado = 'CONFIRMADA';
    sim.enviarCita({ cambio: 'ESTADO', propia: false, cita: citaDePrueba({ estado }) });

    await waitFor(() =>
      expect(within(screen.getByTestId('cita-c1')).getByText('CONFIRMADA')).toBeInTheDocument(),
    );
  });
});
