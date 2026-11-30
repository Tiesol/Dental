import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { paginaDe, servicioDePrueba } from '@/test/factories';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { renderWithProviders } from '@/test/utils';
import { CatalogoServiciosPage } from './CatalogoServiciosPage';

// Doce servicios habilitados, en páginas de 10.
const SERVICIOS = Array.from({ length: 12 }, (_, i) =>
  servicioDePrueba({ id: `s${i + 1}`, nombre: `Servicio ${i + 1}` }),
);

describe('CatalogoServiciosPage: paginación', () => {
  it('muestra el catálogo por páginas y permite pasar a la siguiente', async () => {
    server.use(
      http.get(`${API}/services`, ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get('page'));
        return HttpResponse.json(
          paginaDe(SERVICIOS.slice((page - 1) * 10, page * 10), { page, total: 12 }),
        );
      }),
    );
    const user = userEvent.setup();
    renderWithProviders(<CatalogoServiciosPage />);
    await screen.findByTestId('servicio-s10');

    await user.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByTestId('servicio-s12')).toBeInTheDocument();
    expect(screen.queryByTestId('servicio-s1')).not.toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Paginación' })).toHaveTextContent(
      'Página 2 de 2',
    );
  });

  it('sin servicios avisa que no hay disponibles y no muestra la paginación', async () => {
    server.use(http.get(`${API}/services`, () => HttpResponse.json(paginaDe([]))));

    renderWithProviders(<CatalogoServiciosPage />);

    expect(
      await screen.findByRole('heading', { name: 'Por ahora no hay servicios disponibles' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Paginación' })).not.toBeInTheDocument();
  });
});
