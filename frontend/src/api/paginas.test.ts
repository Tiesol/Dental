import { describe, expect, it, vi } from 'vitest';
import { conQuery, todasLasPaginas } from './paginas';
import type { Page } from './types';

const pagina = (items: number[], page: number, total: number, limit = 2): Page<number> => ({
  items,
  total,
  page,
  limit,
  totalPages: Math.ceil(total / limit),
});

describe('todasLasPaginas', () => {
  it('pide página por página hasta la última y junta los elementos en orden', async () => {
    const paginas = [pagina([1, 2], 1, 5), pagina([3, 4], 2, 5), pagina([5], 3, 5)];
    const pedir = vi.fn((page: number) => Promise.resolve(paginas[page - 1]));

    const todos = await todasLasPaginas(pedir);

    expect(todos).toEqual([1, 2, 3, 4, 5]);
    expect(pedir.mock.calls.map(([page]) => page)).toEqual([1, 2, 3]);
  });

  it('con una lista vacía pide una sola vez', async () => {
    const pedir = vi.fn(() => Promise.resolve(pagina([], 1, 0)));

    const todos = await todasLasPaginas(pedir);

    expect(todos).toEqual([]);
    expect(pedir).toHaveBeenCalledTimes(1);
  });

  it('si una página falla, falla todo: un selector a medias confundiría', async () => {
    const pedir = vi.fn((page: number) =>
      page === 1 ? Promise.resolve(pagina([1, 2], 1, 3)) : Promise.reject(new Error('Sin red')),
    );

    await expect(todasLasPaginas(pedir)).rejects.toThrow('Sin red');
  });
});

describe('conQuery', () => {
  it('agrega solo los parámetros con valor, codificados', () => {
    const ruta = conQuery('/users', {
      q: 'ana pérez',
      role: undefined,
      page: 2,
      activo: false,
      fecha: '',
    });

    expect(ruta).toBe('/users?q=ana+p%C3%A9rez&page=2&activo=false');
  });

  it('sin parámetros deja la ruta tal cual', () => {
    expect(conQuery('/services', {})).toBe('/services');
  });
});
