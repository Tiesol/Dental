import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { odontologoAdminDePrueba, paginaDe } from '@/test/factories';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { renderWithProviders } from '@/test/utils';
import { AdminOdontologosPage } from './AdminOdontologosPage';

// Simula el backend con once odontólogos en páginas de 10. El último puede estar deshabilitado.
function apiDeOdontologos({ ultimoActivo = true } = {}) {
  const odontologos = Array.from({ length: 11 }, (_, i) =>
    odontologoAdminDePrueba({
      id: `d${i + 1}`,
      nombre: `Dra. Número ${i + 1}`,
      activo: i < 10 || ultimoActivo,
    }),
  );
  server.use(
    http.get(`${API}/dentists`, ({ request }) => {
      const page = Number(new URL(request.url).searchParams.get('page'));
      return HttpResponse.json(
        paginaDe(odontologos.slice((page - 1) * 10, page * 10), { page, total: 11 }),
      );
    }),
    http.patch(`${API}/dentists/:id/estado`, async ({ request, params }) => {
      const { activo } = (await request.json()) as { activo: boolean };
      const odontologo = odontologos.find((d) => d.id === params.id);
      return HttpResponse.json({ ...odontologo, activo });
    }),
  );
}

describe('AdminOdontologosPage: paginación', () => {
  it('muestra a los odontólogos por páginas', async () => {
    apiDeOdontologos();
    const user = userEvent.setup();
    renderWithProviders(<AdminOdontologosPage />);
    await screen.findByTestId('odontologo-d10');

    await user.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByTestId('odontologo-d11')).toBeInTheDocument();
    expect(screen.queryByTestId('odontologo-d1')).not.toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Paginación' })).toHaveTextContent(
      'Mostrando 11–11 de 11',
    );
  });

  it('habilitar en otra página actualiza solo esa fila, sin volver a la primera', async () => {
    apiDeOdontologos({ ultimoActivo: false });
    const user = userEvent.setup();
    renderWithProviders(<AdminOdontologosPage />);
    await screen.findByTestId('odontologo-d10');
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    const fila = await screen.findByTestId('odontologo-d11');

    await user.click(within(fila).getByRole('button', { name: 'Habilitar' }));

    expect(await within(fila).findByRole('button', { name: 'Deshabilitar' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Paginación' })).toHaveTextContent(
      'Página 2 de 2',
    );
  });
});
