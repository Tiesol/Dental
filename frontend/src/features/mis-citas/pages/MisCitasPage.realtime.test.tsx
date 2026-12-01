import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import type { AppointmentStatus } from '@/api/types';
import { RealtimeProvider } from '@/features/tiempo-real';
import { testAppointment, testPage } from '@/test/factories';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { simulateRealtime } from '@/test/realtime';
import { renderWithProviders } from '@/test/utils';
import { MisCitasPage } from './MisCitasPage';

describe('MisCitasPage: tiempo real', () => {
  it('cuando el ADMIN confirma la cita, la tabla muestra el estado nuevo sin recargar', async () => {
    let estado: AppointmentStatus = 'PENDIENTE';
    const sim = simulateRealtime();
    server.use(
      sim.handler,
      http.get(`${API}/appointments/mine`, () =>
        HttpResponse.json(testPage([testAppointment({ estado })])),
      ),
    );
    renderWithProviders(
      <RealtimeProvider>
        <MisCitasPage />
      </RealtimeProvider>,
      { withSession: true },
    );
    const row = await screen.findByTestId('cita-c1');
    expect(within(row).getByText('PENDIENTE')).toBeInTheDocument();
    await waitFor(() => expect(sim.connected()).toBe(1));

    estado = 'CONFIRMADA';
    sim.sendAppointment({ cambio: 'ESTADO', propia: false, cita: testAppointment({ estado }) });

    await waitFor(() =>
      expect(within(screen.getByTestId('cita-c1')).getByText('CONFIRMADA')).toBeInTheDocument(),
    );
  });
});
