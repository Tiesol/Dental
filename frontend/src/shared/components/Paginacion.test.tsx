import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Paginacion } from './Paginacion';

const pagina = (cambios: Partial<{ total: number; page: number; totalPages: number }> = {}) => ({
  total: 23,
  page: 2,
  limit: 10,
  totalPages: 3,
  ...cambios,
});

describe('Paginacion', () => {
  it('indica qué filas se muestran, de cuántas y en qué página está', () => {
    render(<Paginacion pagina={pagina()} onCambiar={vi.fn()} />);

    const nav = screen.getByRole('navigation', { name: 'Paginación' });

    expect(nav).toHaveTextContent('Mostrando 11–20 de 23');
    expect(nav).toHaveTextContent('Página 2 de 3');
  });

  it('en la última página cuenta solo hasta el total', () => {
    render(<Paginacion pagina={pagina({ page: 3 })} onCambiar={vi.fn()} />);

    expect(screen.getByRole('navigation')).toHaveTextContent('Mostrando 21–23 de 23');
  });

  it('pide la página anterior y la siguiente', async () => {
    const onCambiar = vi.fn();
    const user = userEvent.setup();
    render(<Paginacion pagina={pagina()} onCambiar={onCambiar} />);

    await user.click(screen.getByRole('button', { name: 'Anterior' }));
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(onCambiar.mock.calls).toEqual([[1], [3]]);
  });

  // aria-disabled y no disabled: el botón conserva el foco para quien navega con teclado.
  it('en la primera página no deja retroceder', async () => {
    const onCambiar = vi.fn();
    const user = userEvent.setup();
    render(<Paginacion pagina={pagina({ page: 1 })} onCambiar={onCambiar} />);
    const anterior = screen.getByRole('button', { name: 'Anterior' });

    await user.click(anterior);

    expect(anterior).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('button', { name: 'Siguiente' })).toHaveAttribute(
      'aria-disabled',
      'false',
    );
    expect(onCambiar).not.toHaveBeenCalled();
  });

  it('en la última página no deja avanzar', async () => {
    const onCambiar = vi.fn();
    const user = userEvent.setup();
    render(<Paginacion pagina={pagina({ page: 3 })} onCambiar={onCambiar} />);
    const siguiente = screen.getByRole('button', { name: 'Siguiente' });

    await user.click(siguiente);

    expect(siguiente).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('button', { name: 'Anterior' })).toHaveAttribute(
      'aria-disabled',
      'false',
    );
    expect(onCambiar).not.toHaveBeenCalled();
  });

  it('mientras llega otra página no deja pedir más', async () => {
    const onCambiar = vi.fn();
    const user = userEvent.setup();
    render(<Paginacion pagina={pagina()} onCambiar={onCambiar} cargando />);

    await user.click(screen.getByRole('button', { name: 'Anterior' }));
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(onCambiar).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Siguiente' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('con una sola página muestra el conteo sin botones', () => {
    render(
      <Paginacion pagina={pagina({ total: 3, page: 1, totalPages: 1 })} onCambiar={vi.fn()} />,
    );

    expect(screen.getByRole('navigation')).toHaveTextContent('Mostrando 1–3 de 3');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('sin resultados no muestra nada', () => {
    const { container } = render(
      <Paginacion pagina={pagina({ total: 0, page: 1, totalPages: 0 })} onCambiar={vi.fn()} />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('acepta un nombre propio para distinguir varias listas en la misma pantalla', () => {
    render(<Paginacion pagina={pagina()} onCambiar={vi.fn()} etiqueta="Páginas de próximas" />);

    expect(screen.getByRole('navigation', { name: 'Páginas de próximas' })).toBeInTheDocument();
  });
});
