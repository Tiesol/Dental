import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { testPage, testUser, testUserDetail } from '@/test/factories';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { chooseOption, renderWithProviders } from '@/test/utils';
import { UsuariosPage } from './UsuariosPage';

const ADMIN = testUserDetail({
  id: 'admin',
  role: 'ADMIN',
  nombre: 'Administrador',
  email: 'admin@clinica.com',
  paciente: null,
});
const ANA = testUserDetail({ id: 'u1', nombre: 'Ana Pérez', email: 'ana@mail.com' });

// Simula el backend: filtra por ?role= y por cada palabra de ?q= en el nombre o el email, sin
// distinguir mayúsculas. Devuelve los cuerpos recibidos en PATCH /users/:id/estado y las consultas
// del listado.
function mockUsersApi(users = [ADMIN, ANA]) {
  const changes: unknown[] = [];
  const requests = vi.fn();
  server.use(
    http.get(`${API}/auth/me`, () => HttpResponse.json(testUser({ id: 'admin', role: 'ADMIN' }))),
    http.get(`${API}/users`, ({ request }) => {
      const params = Object.fromEntries(new URL(request.url).searchParams);
      requests(params);
      const words = (params.q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
      const matching = users.filter(
        (u) =>
          (!params.role || u.role === params.role) &&
          words.every((w) => `${u.nombre} ${u.email}`.toLowerCase().includes(w)),
      );
      return HttpResponse.json(testPage(matching));
    }),
    http.patch(`${API}/users/:id/estado`, async ({ request, params }) => {
      const body = (await request.json()) as { activo: boolean };
      changes.push(body);
      const user = users.find((u) => u.id === params.id);
      return HttpResponse.json({ ...user, activo: body.activo });
    }),
  );
  return { changes, requests };
}

function renderPage() {
  return renderWithProviders(<UsuariosPage />, { withSession: true });
}

describe('UsuariosPage', () => {
  it('pide confirmación antes de deshabilitar y no llama a la API si se cancela', async () => {
    const { changes } = mockUsersApi();
    const user = userEvent.setup();
    renderPage();
    const row = await screen.findByTestId('usuario-u1');

    await user.click(within(row).getByRole('button', { name: 'Deshabilitar' }));
    const dialog = screen.getByRole('dialog', { name: '¿Deshabilitar a Ana Pérez?' });
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));

    expect(changes).toEqual([]);
    expect(within(row).getByText('Habilitado')).toBeInTheDocument();
  });

  it('al confirmar deshabilita al usuario y actualiza su estado en la fila', async () => {
    const { changes } = mockUsersApi();
    const user = userEvent.setup();
    renderPage();
    const row = await screen.findByTestId('usuario-u1');

    await user.click(within(row).getByRole('button', { name: 'Deshabilitar' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Deshabilitar' }));

    expect(await within(row).findByText('Deshabilitado')).toBeInTheDocument();
    expect(changes).toEqual([{ activo: false }]);
  });

  it('habilitar no pide confirmación', async () => {
    const { changes } = mockUsersApi([ADMIN, { ...ANA, activo: false }]);
    const user = userEvent.setup();
    renderPage();
    const row = await screen.findByTestId('usuario-u1');

    await user.click(within(row).getByRole('button', { name: 'Habilitar' }));

    expect(await within(row).findByText('Habilitado')).toBeInTheDocument();
    expect(changes).toEqual([{ activo: true }]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('el ADMIN no puede deshabilitar su propia cuenta', async () => {
    mockUsersApi();
    renderPage();

    const row = await screen.findByTestId('usuario-admin');

    expect(within(row).getByRole('button', { name: 'Deshabilitar' })).toBeDisabled();
  });

  it('la búsqueda la hace el servidor y el total cuenta solo lo que coincide', async () => {
    const { requests } = mockUsersApi();
    const user = userEvent.setup();
    renderPage();
    await screen.findByTestId('usuario-admin');

    await user.type(screen.getByLabelText('Buscar'), 'ana');

    await waitFor(() =>
      expect(screen.getByRole('navigation', { name: 'Paginación' })).toHaveTextContent(
        'Mostrando 1–1 de 1',
      ),
    );
    expect(screen.getByTestId('usuario-u1')).toBeInTheDocument();
    expect(screen.queryByTestId('usuario-admin')).not.toBeInTheDocument();
    expect(requests).toHaveBeenLastCalledWith({ page: '1', q: 'ana' });
  });

  it('filtra por rol en el servidor', async () => {
    const { requests } = mockUsersApi();
    const user = userEvent.setup();
    renderPage();
    await screen.findByTestId('usuario-u1');

    await chooseOption(user, screen.getByLabelText('Rol'), 'Administrador');

    await waitFor(() =>
      expect(screen.getByRole('navigation', { name: 'Paginación' })).toHaveTextContent(
        'Mostrando 1–1 de 1',
      ),
    );
    expect(screen.getByTestId('usuario-admin')).toBeInTheDocument();
    expect(screen.queryByTestId('usuario-u1')).not.toBeInTheDocument();
    expect(requests).toHaveBeenLastCalledWith({ page: '1', role: 'ADMIN' });
  });

  it('busca por email sin distinguir mayúsculas ni minúsculas', async () => {
    mockUsersApi([ADMIN, { ...ANA, email: 'Ana.Perez@Mail.com' }]);
    const user = userEvent.setup();
    renderPage();
    await screen.findByTestId('usuario-u1');

    await user.type(screen.getByLabelText('Buscar'), 'ana.perez@mail');

    await waitFor(() =>
      expect(screen.getByRole('navigation', { name: 'Paginación' })).toHaveTextContent(
        'Mostrando 1–1 de 1',
      ),
    );
    expect(screen.getByTestId('usuario-u1')).toBeInTheDocument();
    expect(screen.queryByTestId('usuario-admin')).not.toBeInTheDocument();
  });

  it('muestra un estado vacío cuando nada coincide con la búsqueda', async () => {
    mockUsersApi();
    const user = userEvent.setup();
    renderPage();
    await screen.findByTestId('usuario-u1');

    await user.type(screen.getByLabelText('Buscar'), 'zzz');

    expect(
      await screen.findByRole('heading', { name: 'No hay usuarios que coincidan' }),
    ).toBeInTheDocument();
  });

  it('muestra el error del backend si no se puede cargar el listado', async () => {
    mockUsersApi();
    server.use(
      http.get(`${API}/users`, () =>
        HttpResponse.json({ statusCode: 403, message: 'No autorizado' }, { status: 403 }),
      ),
    );
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('No autorizado');
  });
});
