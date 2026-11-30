import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { citaDePrueba, paginaDe } from '@/test/factories';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { renderWithProviders } from '@/test/utils';
import { MisCitasPage } from './MisCitasPage';

// Simula el backend: 12 próximas y 3 en el historial, en páginas de 10.
function apiDeMisCitas() {
  const consultas = vi.fn();
  server.use(
    http.get(`${API}/appointments/mine`, ({ request }) => {
      const params = Object.fromEntries(new URL(request.url).searchParams);
      consultas(params);
      const page = Number(params.page);
      const total = params.cuando === 'proximas' ? 12 : 3;
      const desde = (page - 1) * 10;
      const citas = Array.from({ length: Math.min(10, total - desde) }, (_, i) =>
        citaDePrueba({ id: `${params.cuando}-${desde + i + 1}` }),
      );
      return HttpResponse.json(paginaDe(citas, { page, total }));
    }),
  );
  return consultas;
}

describe('MisCitasPage: paginación', () => {
  it('pide la primera página de las próximas y muestra cuántas hay en total', async () => {
    const consultas = apiDeMisCitas();

    renderWithProviders(<MisCitasPage />);

    expect(await screen.findByTestId('cita-proximas-1')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Paginación' })).toHaveTextContent(
      'Mostrando 1–10 de 12',
    );
    expect(consultas).toHaveBeenLastCalledWith({ cuando: 'proximas', page: '1' });
  });

  it('pasa a la página siguiente de la pestaña', async () => {
    const consultas = apiDeMisCitas();
    const user = userEvent.setup();
    renderWithProviders(<MisCitasPage />);
    await screen.findByTestId('cita-proximas-1');

    await user.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByTestId('cita-proximas-11')).toBeInTheDocument();
    expect(screen.queryByTestId('cita-proximas-1')).not.toBeInTheDocument();
    expect(consultas).toHaveBeenLastCalledWith({ cuando: 'proximas', page: '2' });
  });

  it('al cambiar de pestaña empieza en la primera página', async () => {
    const consultas = apiDeMisCitas();
    const user = userEvent.setup();
    renderWithProviders(<MisCitasPage />);
    await screen.findByTestId('cita-proximas-1');
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    await screen.findByTestId('cita-proximas-11');

    await user.click(screen.getByRole('tab', { name: 'Historial' }));

    expect(await screen.findByTestId('cita-historial-1')).toBeInTheDocument();
    expect(consultas).toHaveBeenLastCalledWith({ cuando: 'historial', page: '1' });
    expect(screen.getByRole('navigation', { name: 'Paginación' })).toHaveTextContent(
      'Mostrando 1–3 de 3',
    );
  });
});
