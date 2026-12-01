import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { testPage, testService } from '@/test/factories';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { chooseOption, renderWithProviders } from '@/test/utils';
import { AdminServiciosPage } from './AdminServiciosPage';

// Simula el backend: filtra por ?activo= y devuelve la página pedida (10 por página).
function mockServicesApi(services = [testService()]) {
  const changes: unknown[] = [];
  const requests = vi.fn();
  server.use(
    http.get(`${API}/services`, ({ request }) => {
      const params = Object.fromEntries(new URL(request.url).searchParams);
      requests(params);
      const matching =
        params.activo === undefined
          ? services
          : services.filter((s) => String(s.activo) === params.activo);
      const page = Number(params.page ?? 1);
      return HttpResponse.json(
        testPage(matching.slice((page - 1) * 10, page * 10), { page, total: matching.length }),
      );
    }),
    http.patch(`${API}/services/:id/estado`, async ({ request, params }) => {
      const body = (await request.json()) as { activo: boolean };
      changes.push(body);
      const service = services.find((s) => s.id === params.id);
      return HttpResponse.json({ ...service, activo: body.activo });
    }),
  );
  return { changes, requests };
}

describe('AdminServiciosPage', () => {
  it('no deshabilita el servicio si se cancela la confirmación', async () => {
    const { changes } = mockServicesApi();
    const user = userEvent.setup();
    renderWithProviders(<AdminServiciosPage />);
    const row = await screen.findByTestId('servicio-s1');

    await user.click(within(row).getByRole('button', { name: 'Deshabilitar' }));
    const dialog = screen.getByRole('dialog', { name: '¿Deshabilitar "Limpieza dental"?' });
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));

    expect(changes).toEqual([]);
    expect(within(row).getByText('Habilitado')).toBeInTheDocument();
  });

  it('deshabilita el servicio al confirmar', async () => {
    const { changes } = mockServicesApi();
    const user = userEvent.setup();
    renderWithProviders(<AdminServiciosPage />);
    const row = await screen.findByTestId('servicio-s1');

    await user.click(within(row).getByRole('button', { name: 'Deshabilitar' }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Deshabilitar' }),
    );

    expect(await within(row).findByText('Deshabilitado')).toBeInTheDocument();
    expect(changes).toEqual([{ activo: false }]);
  });

  it('con el catálogo vacío invita a crear el primer servicio', async () => {
    mockServicesApi([]);

    renderWithProviders(<AdminServiciosPage />);

    expect(
      await screen.findByRole('heading', { name: 'Todavía no hay servicios' }),
    ).toBeInTheDocument();
  });

  it('muestra un estado vacío cuando nada coincide con el filtro', async () => {
    mockServicesApi();
    const user = userEvent.setup();
    renderWithProviders(<AdminServiciosPage />);
    await screen.findByTestId('servicio-s1');

    await chooseOption(user, screen.getByLabelText('Estado'), 'Deshabilitados');

    expect(
      await screen.findByRole('heading', { name: 'No hay servicios que coincidan' }),
    ).toBeInTheDocument();
  });

  it('el filtro de estado lo aplica el servidor, desde la primera página', async () => {
    const { requests } = mockServicesApi([
      testService({ id: 's1', nombre: 'Limpieza dental' }),
      testService({ id: 's2', nombre: 'Ortodoncia', activo: false }),
    ]);
    const user = userEvent.setup();
    renderWithProviders(<AdminServiciosPage />);
    await screen.findByTestId('servicio-s1');

    await chooseOption(user, screen.getByLabelText('Estado'), 'Deshabilitados');

    expect(await screen.findByTestId('servicio-s2')).toBeInTheDocument();
    expect(screen.queryByTestId('servicio-s1')).not.toBeInTheDocument();
    expect(requests).toHaveBeenLastCalledWith({ page: '1', activo: 'false' });
  });

  it('muestra el catálogo por páginas de 10', async () => {
    mockServicesApi(
      Array.from({ length: 12 }, (_, i) =>
        testService({ id: `s${i + 1}`, nombre: `Servicio ${i + 1}` }),
      ),
    );
    const user = userEvent.setup();
    renderWithProviders(<AdminServiciosPage />);
    await screen.findByTestId('servicio-s10');

    await user.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByTestId('servicio-s12')).toBeInTheDocument();
    expect(screen.queryByTestId('servicio-s1')).not.toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Paginación' })).toHaveTextContent(
      'Mostrando 11–12 de 12',
    );
  });
});
