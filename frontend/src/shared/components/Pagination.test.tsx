import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Pagination } from './Pagination';

const pageData = (changes: Partial<{ total: number; page: number; totalPages: number }> = {}) => ({
  total: 23,
  page: 2,
  limit: 10,
  totalPages: 3,
  ...changes,
});

describe('Paginacion', () => {
  it('indica qué filas se muestran, de cuántas y en qué página está', () => {
    render(<Pagination page={pageData()} onChange={vi.fn()} />);

    const nav = screen.getByRole('navigation', { name: 'Paginación' });

    expect(nav).toHaveTextContent('Mostrando 11–20 de 23');
    expect(nav).toHaveTextContent('Página 2 de 3');
  });

  it('en la última página cuenta solo hasta el total', () => {
    render(<Pagination page={pageData({ page: 3 })} onChange={vi.fn()} />);

    expect(screen.getByRole('navigation')).toHaveTextContent('Mostrando 21–23 de 23');
  });

  it('pide la página anterior y la siguiente', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Pagination page={pageData()} onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: 'Anterior' }));
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(onChange.mock.calls).toEqual([[1], [3]]);
  });

  // aria-disabled y no disabled: el botón conserva el foco para quien navega con teclado.
  it('en la primera página no deja retroceder', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Pagination page={pageData({ page: 1 })} onChange={onChange} />);
    const previous = screen.getByRole('button', { name: 'Anterior' });

    await user.click(previous);

    expect(previous).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('button', { name: 'Siguiente' })).toHaveAttribute(
      'aria-disabled',
      'false',
    );
    expect(onChange).not.toHaveBeenCalled();
  });

  it('en la última página no deja avanzar', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Pagination page={pageData({ page: 3 })} onChange={onChange} />);
    const next = screen.getByRole('button', { name: 'Siguiente' });

    await user.click(next);

    expect(next).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('button', { name: 'Anterior' })).toHaveAttribute(
      'aria-disabled',
      'false',
    );
    expect(onChange).not.toHaveBeenCalled();
  });

  it('mientras llega otra página no deja pedir más', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Pagination page={pageData()} onChange={onChange} loading />);

    await user.click(screen.getByRole('button', { name: 'Anterior' }));
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Siguiente' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('con una sola página muestra el conteo sin botones', () => {
    render(<Pagination page={pageData({ total: 3, page: 1, totalPages: 1 })} onChange={vi.fn()} />);

    expect(screen.getByRole('navigation')).toHaveTextContent('Mostrando 1–3 de 3');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('sin resultados no muestra nada', () => {
    const { container } = render(
      <Pagination page={pageData({ total: 0, page: 1, totalPages: 0 })} onChange={vi.fn()} />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('acepta un nombre propio para distinguir varias listas en la misma pantalla', () => {
    render(<Pagination page={pageData()} onChange={vi.fn()} label="Páginas de próximas" />);

    expect(screen.getByRole('navigation', { name: 'Páginas de próximas' })).toBeInTheDocument();
  });
});
