import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import type { EstadoCita } from '@/api/types';
import { TiempoRealProvider } from '@/features/tiempo-real';
import { citaDePrueba, odontologoAdminDePrueba, paginaDe, usuarioDePrueba } from '@/test/factories';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { simularTiempoReal } from '@/test/tiempo-real';
import { renderWithProviders } from '@/test/utils';
import { AdminCitasPage } from './AdminCitasPage';

describe('AdminCitasPage: tiempo real', () => {
  it('si el paciente cancela, la fila pasa a CANCELADA sin recargar la página', async () => {
    let estado: EstadoCita = 'CONFIRMADA';
    const sim = simularTiempoReal();
    server.use(
      sim.handler,
      http.get(`${API}/auth/me`, () =>
        HttpResponse.json(usuarioDePrueba({ role: 'ADMIN', patientId: undefined })),
      ),
      http.get(`${API}/dentists`, () => HttpResponse.json(paginaDe([odontologoAdminDePrueba()]))),
      http.get(`${API}/appointments`, () =>
        HttpResponse.json(paginaDe([citaDePrueba({ estado })])),
      ),
    );
    renderWithProviders(
      <TiempoRealProvider>
        <AdminCitasPage />
      </TiempoRealProvider>,
      { conSesion: true, route: '/admin/citas' },
    );
    expect(within(await screen.findByTestId('cita-c1')).getByText('CONFIRMADA')).toBeVisible();
    await waitFor(() => expect(sim.conectados()).toBe(1));

    estado = 'CANCELADA';
    sim.enviarCita({ cambio: 'ESTADO', propia: false, cita: citaDePrueba({ estado }) });

    await waitFor(() =>
      expect(within(screen.getByTestId('cita-c1')).getByText('CANCELADA')).toBeInTheDocument(),
    );
  });
});
