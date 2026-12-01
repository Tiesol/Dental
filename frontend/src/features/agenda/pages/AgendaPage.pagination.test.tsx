import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { testAppointment, testPage, testUser } from '@/test/factories';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { renderWithProviders } from '@/test/utils';
import { AgendaPage } from './AgendaPage';

// Simula el backend: una cita hoy y 15 en los próximos días, en páginas de 10.
function mockAgendaApi() {
  const todayRequests = vi.fn();
  const requestedPages = vi.fn();
  server.use(
    http.get(`${API}/auth/me`, () =>
      HttpResponse.json(testUser({ role: 'ODONTOLOGO', dentistId: 'd1' })),
    ),
    http.get(`${API}/dentists/me/agenda`, () => {
      todayRequests();
      return HttpResponse.json([testAppointment({ id: 'de-hoy' })]);
    }),
    http.get(`${API}/dentists/me/agenda/upcoming`, ({ request }) => {
      const page = Number(new URL(request.url).searchParams.get('page'));
      requestedPages(page);
      return HttpResponse.json(
        testPage([testAppointment({ id: `proxima-pagina-${page}` })], { page, total: 15 }),
      );
    }),
  );
  return { todayRequests, requestedPages };
}

describe('AgendaPage: paginación de las próximas', () => {
  it('pide la primera página de las próximas e indica el total', async () => {
    const { requestedPages } = mockAgendaApi();

    renderWithProviders(<AgendaPage />, { withSession: true });

    expect(await screen.findByTestId('cita-proxima-pagina-1')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Páginas de próximas' })).toHaveTextContent(
      'Mostrando 1–10 de 15',
    );
    expect(requestedPages).toHaveBeenLastCalledWith(1);
  });

  it('cambia de página sin volver a pedir las citas de hoy', async () => {
    const { todayRequests, requestedPages } = mockAgendaApi();
    const user = userEvent.setup();
    renderWithProviders(<AgendaPage />, { withSession: true });
    await screen.findByTestId('cita-proxima-pagina-1');
    await screen.findByTestId('cita-de-hoy');

    const pagination = screen.getByRole('navigation', { name: 'Páginas de próximas' });
    await user.click(within(pagination).getByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByTestId('cita-proxima-pagina-2')).toBeInTheDocument();
    expect(requestedPages).toHaveBeenLastCalledWith(2);
    expect(todayRequests).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('cita-de-hoy')).toBeInTheDocument();
  });
});
