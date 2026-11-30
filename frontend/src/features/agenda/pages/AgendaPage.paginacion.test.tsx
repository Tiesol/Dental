import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { citaDePrueba, paginaDe, usuarioDePrueba } from '@/test/factories';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { renderWithProviders } from '@/test/utils';
import { AgendaPage } from './AgendaPage';

// Simula el backend: una cita hoy y 15 en los próximos días, en páginas de 10.
function apiDeAgenda() {
  const consultasDeHoy = vi.fn();
  const paginasPedidas = vi.fn();
  server.use(
    http.get(`${API}/auth/me`, () =>
      HttpResponse.json(usuarioDePrueba({ role: 'ODONTOLOGO', dentistId: 'd1' })),
    ),
    http.get(`${API}/dentists/me/agenda`, () => {
      consultasDeHoy();
      return HttpResponse.json([citaDePrueba({ id: 'de-hoy' })]);
    }),
    http.get(`${API}/dentists/me/agenda/upcoming`, ({ request }) => {
      const page = Number(new URL(request.url).searchParams.get('page'));
      paginasPedidas(page);
      return HttpResponse.json(
        paginaDe([citaDePrueba({ id: `proxima-pagina-${page}` })], { page, total: 15 }),
      );
    }),
  );
  return { consultasDeHoy, paginasPedidas };
}

describe('AgendaPage: paginación de las próximas', () => {
  it('pide la primera página de las próximas e indica el total', async () => {
    const { paginasPedidas } = apiDeAgenda();

    renderWithProviders(<AgendaPage />, { conSesion: true });

    expect(await screen.findByTestId('cita-proxima-pagina-1')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Páginas de próximas' })).toHaveTextContent(
      'Mostrando 1–10 de 15',
    );
    expect(paginasPedidas).toHaveBeenLastCalledWith(1);
  });

  it('cambia de página sin volver a pedir las citas de hoy', async () => {
    const { consultasDeHoy, paginasPedidas } = apiDeAgenda();
    const user = userEvent.setup();
    renderWithProviders(<AgendaPage />, { conSesion: true });
    await screen.findByTestId('cita-proxima-pagina-1');
    await screen.findByTestId('cita-de-hoy');

    const paginacion = screen.getByRole('navigation', { name: 'Páginas de próximas' });
    await user.click(within(paginacion).getByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByTestId('cita-proxima-pagina-2')).toBeInTheDocument();
    expect(paginasPedidas).toHaveBeenLastCalledWith(2);
    expect(consultasDeHoy).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('cita-de-hoy')).toBeInTheDocument();
  });
});
