import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import type { AppointmentStatus } from '@/api/types';
import { RealtimeProvider } from '@/features/tiempo-real';
import { testAppointment, testAdminDentist, testPage, testUser } from '@/test/factories';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { simulateRealtime } from '@/test/realtime';
import { renderWithProviders } from '@/test/utils';
import { AdminCitasPage } from './AdminCitasPage';

describe('AdminCitasPage: tiempo real', () => {
  it('si el paciente cancela, la fila pasa a CANCELADA sin recargar la página', async () => {
    let estado: AppointmentStatus = 'CONFIRMADA';
    const sim = simulateRealtime();
    server.use(
      sim.handler,
      http.get(`${API}/auth/me`, () =>
        HttpResponse.json(testUser({ role: 'ADMIN', patientId: undefined })),
      ),
      http.get(`${API}/dentists`, () => HttpResponse.json(testPage([testAdminDentist()]))),
      http.get(`${API}/appointments`, () =>
        HttpResponse.json(testPage([testAppointment({ estado })])),
      ),
    );
    renderWithProviders(
      <RealtimeProvider>
        <AdminCitasPage />
      </RealtimeProvider>,
      { withSession: true, route: '/admin/citas' },
    );
    expect(within(await screen.findByTestId('cita-c1')).getByText('CONFIRMADA')).toBeVisible();
    await waitFor(() => expect(sim.connected()).toBe(1));

    estado = 'CANCELADA';
    sim.sendAppointment({ cambio: 'ESTADO', propia: false, cita: testAppointment({ estado }) });

    await waitFor(() =>
      expect(within(screen.getByTestId('cita-c1')).getByText('CANCELADA')).toBeInTheDocument(),
    );
  });
});
