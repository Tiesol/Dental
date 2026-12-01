import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import type { AppointmentResponse } from '@/api/types';
import { RealtimeProvider } from '@/features/tiempo-real';
import { testAppointment, testPage, testUser } from '@/test/factories';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { simulateRealtime } from '@/test/realtime';
import { renderWithProviders } from '@/test/utils';
import { AgendaPage } from './AgendaPage';

describe('AgendaPage: tiempo real', () => {
  it('una cita que un paciente acaba de reservar aparece sin recargar', async () => {
    let proximas: AppointmentResponse[] = [];
    const sim = simulateRealtime();
    server.use(
      sim.handler,
      http.get(`${API}/auth/me`, () =>
        HttpResponse.json(testUser({ role: 'ODONTOLOGO', dentistId: 'd1' })),
      ),
      http.get(`${API}/dentists/me/agenda`, () => HttpResponse.json([])),
      http.get(`${API}/dentists/me/agenda/upcoming`, () => HttpResponse.json(testPage(proximas))),
    );
    renderWithProviders(
      <RealtimeProvider>
        <AgendaPage />
      </RealtimeProvider>,
      { withSession: true },
    );
    expect(await screen.findByText('No tienes citas próximas')).toBeInTheDocument();
    await waitFor(() => expect(sim.connected()).toBe(1));

    const newOne = testAppointment({ id: 'nueva' });
    proximas = [newOne];
    sim.sendAppointment({ cambio: 'RESERVA', propia: false, cita: newOne });

    const row = await screen.findByTestId('cita-nueva');
    expect(within(row).getByText('PENDIENTE')).toBeInTheDocument();
  });
});
