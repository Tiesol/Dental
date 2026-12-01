import { describe, expect, it, vi } from 'vitest';
import { fetchAllPages, withQuery } from './pagination';
import type { Page } from './types';

const pageOf = (items: number[], page: number, total: number, limit = 2): Page<number> => ({
  items,
  total,
  page,
  limit,
  totalPages: Math.ceil(total / limit),
});

describe('fetchAllPages', () => {
  it('pide página por página hasta la última y junta los elementos en orden', async () => {
    const pages = [pageOf([1, 2], 1, 5), pageOf([3, 4], 2, 5), pageOf([5], 3, 5)];
    const fetchPage = vi.fn((page: number) => Promise.resolve(pages[page - 1]));

    const all = await fetchAllPages(fetchPage);

    expect(all).toEqual([1, 2, 3, 4, 5]);
    expect(fetchPage.mock.calls.map(([page]) => page)).toEqual([1, 2, 3]);
  });

  it('con una lista vacía pide una sola vez', async () => {
    const fetchPage = vi.fn(() => Promise.resolve(pageOf([], 1, 0)));

    const all = await fetchAllPages(fetchPage);

    expect(all).toEqual([]);
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it('si una página falla, falla todo: un selector a medias confundiría', async () => {
    const fetchPage = vi.fn((page: number) =>
      page === 1 ? Promise.resolve(pageOf([1, 2], 1, 3)) : Promise.reject(new Error('Sin red')),
    );

    await expect(fetchAllPages(fetchPage)).rejects.toThrow('Sin red');
  });
});

describe('withQuery', () => {
  it('agrega solo los parámetros con valor, codificados', () => {
    const path = withQuery('/users', {
      q: 'ana pérez',
      role: undefined,
      page: 2,
      activo: false,
      fecha: '',
    });

    expect(path).toBe('/users?q=ana+p%C3%A9rez&page=2&activo=false');
  });

  it('sin parámetros deja la ruta tal cual', () => {
    expect(withQuery('/services', {})).toBe('/services');
  });
});
