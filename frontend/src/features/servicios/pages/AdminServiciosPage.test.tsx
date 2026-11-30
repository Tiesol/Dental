import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { paginaDe, servicioDePrueba } from '@/test/factories';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { elegirOpcion, renderWithProviders } from '@/test/utils';
import { AdminServiciosPage } from './AdminServiciosPage';

// Simula el backend: filtra por ?activo= y devuelve la página pedida (10 por página).
function apiDeServicios(servicios = [servicioDePrueba()]) {
  const cambios: unknown[] = [];
  const consultas = vi.fn();
  server.use(
    http.get(`${API}/services`, ({ request }) => {
      const params = Object.fromEntries(new URL(request.url).searchParams);
      consultas(params);
      const filtrados =
        params.activo === undefined
          ? servicios
          : servicios.filter((s) => String(s.activo) === params.activo);
      const page = Number(params.page ?? 1);
      return HttpResponse.json(
        paginaDe(filtrados.slice((page - 1) * 10, page * 10), { page, total: filtrados.length }),
      );
    }),
    http.patch(`${API}/services/:id/estado`, async ({ request, params }) => {
      const body = (await request.json()) as { activo: boolean };
      cambios.push(body);
      const servicio = servicios.find((s) => s.id === params.id);
      return HttpResponse.json({ ...servicio, activo: body.activo });
    }),
  );
  return Object.assign(cambios, { consultas });
}

describe('AdminServiciosPage', () => {
  it('no deshabilita el servicio si se cancela la confirmación', async () => {
    const cambios = apiDeServicios();
    const user = userEvent.setup();
    renderWithProviders(<AdminServiciosPage />);
    const fila = await screen.findByTestId('servicio-s1');

    await user.click(within(fila).getByRole('button', { name: 'Deshabilitar' }));
    const dialogo = screen.getByRole('dialog', { name: '¿Deshabilitar "Limpieza dental"?' });
    await user.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));

    expect(cambios).toEqual([]);
    expect(within(fila).getByText('Habilitado')).toBeInTheDocument();
  });

  it('deshabilita el servicio al confirmar', async () => {
    const cambios = apiDeServicios();
    const user = userEvent.setup();
    renderWithProviders(<AdminServiciosPage />);
    const fila = await screen.findByTestId('servicio-s1');

    await user.click(within(fila).getByRole('button', { name: 'Deshabilitar' }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Deshabilitar' }),
    );

    expect(await within(fila).findByText('Deshabilitado')).toBeInTheDocument();
    expect(cambios).toEqual([{ activo: false }]);
  });

  it('con el catálogo vacío invita a crear el primer servicio', async () => {
    apiDeServicios([]);

    renderWithProviders(<AdminServiciosPage />);

    expect(
      await screen.findByRole('heading', { name: 'Todavía no hay servicios' }),
    ).toBeInTheDocument();
  });

  it('muestra un estado vacío cuando nada coincide con el filtro', async () => {
    apiDeServicios();
    const user = userEvent.setup();
    renderWithProviders(<AdminServiciosPage />);
    await screen.findByTestId('servicio-s1');

    await elegirOpcion(user, screen.getByLabelText('Estado'), 'Deshabilitados');

    expect(
      await screen.findByRole('heading', { name: 'No hay servicios que coincidan' }),
    ).toBeInTheDocument();
  });

  it('el filtro de estado lo aplica el servidor, desde la primera página', async () => {
    const { consultas } = apiDeServicios([
      servicioDePrueba({ id: 's1', nombre: 'Limpieza dental' }),
      servicioDePrueba({ id: 's2', nombre: 'Ortodoncia', activo: false }),
    ]);
    const user = userEvent.setup();
    renderWithProviders(<AdminServiciosPage />);
    await screen.findByTestId('servicio-s1');

    await elegirOpcion(user, screen.getByLabelText('Estado'), 'Deshabilitados');

    expect(await screen.findByTestId('servicio-s2')).toBeInTheDocument();
    expect(screen.queryByTestId('servicio-s1')).not.toBeInTheDocument();
    expect(consultas).toHaveBeenLastCalledWith({ page: '1', activo: 'false' });
  });

  it('muestra el catálogo por páginas de 10', async () => {
    apiDeServicios(
      Array.from({ length: 12 }, (_, i) =>
        servicioDePrueba({ id: `s${i + 1}`, nombre: `Servicio ${i + 1}` }),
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
