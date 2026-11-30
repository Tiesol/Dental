import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { paginaDe, usuarioDePrueba, usuarioDetalleDePrueba } from '@/test/factories';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { elegirOpcion, renderWithProviders } from '@/test/utils';
import { UsuariosPage } from './UsuariosPage';

const ADMIN = usuarioDetalleDePrueba({
  id: 'admin',
  role: 'ADMIN',
  nombre: 'Administrador',
  email: 'admin@clinica.com',
  paciente: null,
});
const ANA = usuarioDetalleDePrueba({ id: 'u1', nombre: 'Ana Pérez', email: 'ana@mail.com' });

// Simula el backend: filtra por ?role= y por cada palabra de ?q= en el nombre o el email.
// Devuelve los cuerpos recibidos en PATCH /users/:id/estado y las consultas del listado.
function apiDeUsuarios(usuarios = [ADMIN, ANA]) {
  const cambios: unknown[] = [];
  const consultas = vi.fn();
  server.use(
    http.get(`${API}/auth/me`, () =>
      HttpResponse.json(usuarioDePrueba({ id: 'admin', role: 'ADMIN' })),
    ),
    http.get(`${API}/users`, ({ request }) => {
      const params = Object.fromEntries(new URL(request.url).searchParams);
      consultas(params);
      const palabras = (params.q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
      const filtrados = usuarios.filter(
        (u) =>
          (!params.role || u.role === params.role) &&
          palabras.every((p) => `${u.nombre} ${u.email}`.toLowerCase().includes(p)),
      );
      return HttpResponse.json(paginaDe(filtrados));
    }),
    http.patch(`${API}/users/:id/estado`, async ({ request, params }) => {
      const body = (await request.json()) as { activo: boolean };
      cambios.push(body);
      const usuario = usuarios.find((u) => u.id === params.id);
      return HttpResponse.json({ ...usuario, activo: body.activo });
    }),
  );
  return { cambios, consultas };
}

function renderPagina() {
  return renderWithProviders(<UsuariosPage />, { conSesion: true });
}

describe('UsuariosPage', () => {
  it('pide confirmación antes de deshabilitar y no llama a la API si se cancela', async () => {
    const { cambios } = apiDeUsuarios();
    const user = userEvent.setup();
    renderPagina();
    const fila = await screen.findByTestId('usuario-u1');

    await user.click(within(fila).getByRole('button', { name: 'Deshabilitar' }));
    const dialogo = screen.getByRole('dialog', { name: '¿Deshabilitar a Ana Pérez?' });
    await user.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));

    expect(cambios).toEqual([]);
    expect(within(fila).getByText('Habilitado')).toBeInTheDocument();
  });

  it('al confirmar deshabilita al usuario y actualiza su estado en la fila', async () => {
    const { cambios } = apiDeUsuarios();
    const user = userEvent.setup();
    renderPagina();
    const fila = await screen.findByTestId('usuario-u1');

    await user.click(within(fila).getByRole('button', { name: 'Deshabilitar' }));
    const dialogo = screen.getByRole('dialog');
    await user.click(within(dialogo).getByRole('button', { name: 'Deshabilitar' }));

    expect(await within(fila).findByText('Deshabilitado')).toBeInTheDocument();
    expect(cambios).toEqual([{ activo: false }]);
  });

  it('habilitar no pide confirmación', async () => {
    const { cambios } = apiDeUsuarios([ADMIN, { ...ANA, activo: false }]);
    const user = userEvent.setup();
    renderPagina();
    const fila = await screen.findByTestId('usuario-u1');

    await user.click(within(fila).getByRole('button', { name: 'Habilitar' }));

    expect(await within(fila).findByText('Habilitado')).toBeInTheDocument();
    expect(cambios).toEqual([{ activo: true }]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('el ADMIN no puede deshabilitar su propia cuenta', async () => {
    apiDeUsuarios();
    renderPagina();

    const fila = await screen.findByTestId('usuario-admin');

    expect(within(fila).getByRole('button', { name: 'Deshabilitar' })).toBeDisabled();
  });

  it('la búsqueda la hace el servidor y el total cuenta solo lo que coincide', async () => {
    const { consultas } = apiDeUsuarios();
    const user = userEvent.setup();
    renderPagina();
    await screen.findByTestId('usuario-admin');

    await user.type(screen.getByLabelText('Buscar'), 'ana');

    await waitFor(() =>
      expect(screen.getByRole('navigation', { name: 'Paginación' })).toHaveTextContent(
        'Mostrando 1–1 de 1',
      ),
    );
    expect(screen.getByTestId('usuario-u1')).toBeInTheDocument();
    expect(screen.queryByTestId('usuario-admin')).not.toBeInTheDocument();
    expect(consultas).toHaveBeenLastCalledWith({ page: '1', q: 'ana' });
  });

  it('filtra por rol en el servidor', async () => {
    const { consultas } = apiDeUsuarios();
    const user = userEvent.setup();
    renderPagina();
    await screen.findByTestId('usuario-u1');

    await elegirOpcion(user, screen.getByLabelText('Rol'), 'Administrador');

    await waitFor(() =>
      expect(screen.getByRole('navigation', { name: 'Paginación' })).toHaveTextContent(
        'Mostrando 1–1 de 1',
      ),
    );
    expect(screen.getByTestId('usuario-admin')).toBeInTheDocument();
    expect(screen.queryByTestId('usuario-u1')).not.toBeInTheDocument();
    expect(consultas).toHaveBeenLastCalledWith({ page: '1', role: 'ADMIN' });
  });

  it('muestra un estado vacío cuando nada coincide con la búsqueda', async () => {
    apiDeUsuarios();
    const user = userEvent.setup();
    renderPagina();
    await screen.findByTestId('usuario-u1');

    await user.type(screen.getByLabelText('Buscar'), 'zzz');

    expect(
      await screen.findByRole('heading', { name: 'No hay usuarios que coincidan' }),
    ).toBeInTheDocument();
  });

  it('muestra el error del backend si no se puede cargar el listado', async () => {
    apiDeUsuarios();
    server.use(
      http.get(`${API}/users`, () =>
        HttpResponse.json({ statusCode: 403, message: 'No autorizado' }, { status: 403 }),
      ),
    );
    renderPagina();

    expect(await screen.findByRole('alert')).toHaveTextContent('No autorizado');
  });
});
