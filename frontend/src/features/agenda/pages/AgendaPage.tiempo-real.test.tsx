import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import type { AppointmentResponse } from '@/api/types';
import { TiempoRealProvider } from '@/features/tiempo-real';
import { citaDePrueba, paginaDe, usuarioDePrueba } from '@/test/factories';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { simularTiempoReal } from '@/test/tiempo-real';
import { renderWithProviders } from '@/test/utils';
import { AgendaPage } from './AgendaPage';

describe('AgendaPage: tiempo real', () => {
  it('una cita que un paciente acaba de reservar aparece sin recargar', async () => {
    let proximas: AppointmentResponse[] = [];
    const sim = simularTiempoReal();
    server.use(
      sim.handler,
      http.get(`${API}/auth/me`, () =>
        HttpResponse.json(usuarioDePrueba({ role: 'ODONTOLOGO', dentistId: 'd1' })),
      ),
      http.get(`${API}/dentists/me/agenda`, () => HttpResponse.json([])),
      http.get(`${API}/dentists/me/agenda/upcoming`, () => HttpResponse.json(paginaDe(proximas))),
    );
    renderWithProviders(
      <TiempoRealProvider>
        <AgendaPage />
      </TiempoRealProvider>,
      { conSesion: true },
    );
    expect(await screen.findByText('No tienes citas próximas')).toBeInTheDocument();
    await waitFor(() => expect(sim.conectados()).toBe(1));

    const nueva = citaDePrueba({ id: 'nueva' });
    proximas = [nueva];
    sim.enviarCita({ cambio: 'RESERVA', propia: false, cita: nueva });

    const fila = await screen.findByTestId('cita-nueva');
    expect(within(fila).getByText('PENDIENTE')).toBeInTheDocument();
  });
});
