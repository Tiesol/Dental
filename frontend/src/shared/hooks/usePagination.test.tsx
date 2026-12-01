import { act, renderHook, waitFor } from '@testing-library/react';
import { useCallback } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { Page } from '@/api/types';
import { usePagination } from './usePagination';

const makePage = (items: string[], page: number, total: number, limit = 2): Page<string> => ({
  items,
  total,
  page,
  limit,
  totalPages: Math.ceil(total / limit),
});

// Cinco elementos en páginas de dos: a b | c d | e
const PAGINAS = [makePage(['a', 'b'], 1, 5), makePage(['c', 'd'], 2, 5), makePage(['e'], 3, 5)];
const backend = (page: number) => Promise.resolve(PAGINAS[page - 1] ?? makePage([], page, 5));

describe('usePagination', () => {
  it('empieza cargando y luego muestra la primera página', async () => {
    const load = vi.fn(backend);
    const { result } = renderHook(() => usePagination(load));

    expect(result.current.state).toEqual({ status: 'cargando' });

    await waitFor(() =>
      expect(result.current.state).toEqual({
        status: 'ok',
        page: PAGINAS[0],
        refreshing: false,
      }),
    );
    expect(load).toHaveBeenCalledWith(1, expect.any(AbortSignal));
  });

  it('al pedir otra página sigue mostrando la actual hasta que llega la nueva', async () => {
    let deliver: (p: Page<string>) => void = () => {};
    const load = vi.fn((page: number) =>
      page === 1
        ? backend(1)
        : new Promise<Page<string>>((resolve) => {
            deliver = resolve;
          }),
    );
    const { result } = renderHook(() => usePagination(load));
    await waitFor(() => expect(result.current.state.status).toBe('ok'));

    act(() => result.current.goTo(2));

    expect(result.current.state).toEqual({
      status: 'ok',
      page: PAGINAS[0],
      refreshing: true,
    });
    await act(async () => deliver(PAGINAS[1]));
    expect(result.current.state).toEqual({
      status: 'ok',
      page: PAGINAS[1],
      refreshing: false,
    });
  });

  it('si cambia la consulta (otro filtro) vuelve a la primera página', async () => {
    const api = vi.fn((_filter: string, page: number, _signal: AbortSignal) => backend(page));
    const { result, rerender } = renderHook(
      ({ filter }) =>
        usePagination(
          useCallback((page: number, signal: AbortSignal) => api(filter, page, signal), [filter]),
        ),
      { initialProps: { filter: 'todos' } },
    );
    await waitFor(() => expect(result.current.state.status).toBe('ok'));
    act(() => result.current.goTo(3));
    await waitFor(() => expect(api).toHaveBeenLastCalledWith('todos', 3, expect.any(AbortSignal)));

    rerender({ filter: 'habilitados' });

    await waitFor(() =>
      expect(api).toHaveBeenLastCalledWith('habilitados', 1, expect.any(AbortSignal)),
    );
  });

  it('con otra consulta muestra "cargando": no deja a la vista resultados del filtro anterior', async () => {
    const api = vi.fn((filter: string, page: number, _signal: AbortSignal) =>
      filter === 'todos' ? backend(page) : new Promise<Page<string>>(() => {}),
    );
    const { result, rerender } = renderHook(
      ({ filter }) =>
        usePagination(
          useCallback((page: number, signal: AbortSignal) => api(filter, page, signal), [filter]),
        ),
      { initialProps: { filter: 'todos' } },
    );
    await waitFor(() => expect(result.current.state.status).toBe('ok'));

    rerender({ filter: 'habilitados' });

    expect(result.current.state).toEqual({ status: 'cargando' });
  });

  it('si la página pedida ya no existe (quedan menos filas), muestra la última', async () => {
    const load = vi.fn(backend);
    const { result } = renderHook(() => usePagination(load));
    await waitFor(() => expect(result.current.state.status).toBe('ok'));

    act(() => result.current.goTo(7));

    await waitFor(() =>
      expect(result.current.state).toEqual({
        status: 'ok',
        page: PAGINAS[2],
        refreshing: false,
      }),
    );
    expect(load.mock.calls.map(([page]) => page)).toEqual([1, 7, 3]);
  });

  it('recargar vuelve a pedir la misma página', async () => {
    const load = vi.fn(backend);
    const { result } = renderHook(() => usePagination(load));
    await waitFor(() => expect(result.current.state.status).toBe('ok'));
    act(() => result.current.goTo(2));
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));

    act(() => result.current.reload());

    await waitFor(() => expect(load).toHaveBeenCalledTimes(3));
    expect(load).toHaveBeenLastCalledWith(2, expect.any(AbortSignal));
  });

  it('actualizar cambia los elementos mostrados sin volver a pedirlos', async () => {
    const load = vi.fn(backend);
    const { result } = renderHook(() => usePagination(load));
    await waitFor(() => expect(result.current.state.status).toBe('ok'));

    act(() => result.current.update((items) => items.map((i) => i.toUpperCase())));

    expect(result.current.state).toMatchObject({ status: 'ok', page: { items: ['A', 'B'] } });
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('muestra el mensaje si la consulta falla', async () => {
    const load = vi.fn(() => Promise.reject(new Error('Falló el servidor')));
    const { result } = renderHook(() => usePagination(load));

    await waitFor(() =>
      expect(result.current.state).toEqual({ status: 'error', message: 'Falló el servidor' }),
    );
  });
});
