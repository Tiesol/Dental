import { act, renderHook, waitFor } from '@testing-library/react';
import { useCallback } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { Page } from '@/api/types';
import { usePaginado } from './usePaginado';

const pagina = (items: string[], page: number, total: number, limit = 2): Page<string> => ({
  items,
  total,
  page,
  limit,
  totalPages: Math.ceil(total / limit),
});

// Cinco elementos en páginas de dos: a b | c d | e
const PAGINAS = [pagina(['a', 'b'], 1, 5), pagina(['c', 'd'], 2, 5), pagina(['e'], 3, 5)];
const servidor = (page: number) => Promise.resolve(PAGINAS[page - 1] ?? pagina([], page, 5));

describe('usePaginado', () => {
  it('empieza cargando y luego muestra la primera página', async () => {
    const cargar = vi.fn(servidor);
    const { result } = renderHook(() => usePaginado(cargar));

    expect(result.current.estado).toEqual({ status: 'cargando' });

    await waitFor(() =>
      expect(result.current.estado).toEqual({
        status: 'ok',
        pagina: PAGINAS[0],
        actualizando: false,
      }),
    );
    expect(cargar).toHaveBeenCalledWith(1, expect.any(AbortSignal));
  });

  it('al pedir otra página sigue mostrando la actual hasta que llega la nueva', async () => {
    let entregar: (p: Page<string>) => void = () => {};
    const cargar = vi.fn((page: number) =>
      page === 1
        ? servidor(1)
        : new Promise<Page<string>>((resolve) => {
            entregar = resolve;
          }),
    );
    const { result } = renderHook(() => usePaginado(cargar));
    await waitFor(() => expect(result.current.estado.status).toBe('ok'));

    act(() => result.current.irA(2));

    expect(result.current.estado).toEqual({
      status: 'ok',
      pagina: PAGINAS[0],
      actualizando: true,
    });
    await act(async () => entregar(PAGINAS[1]));
    expect(result.current.estado).toEqual({
      status: 'ok',
      pagina: PAGINAS[1],
      actualizando: false,
    });
  });

  it('si cambia la consulta (otro filtro) vuelve a la primera página', async () => {
    const api = vi.fn((_filtro: string, page: number, _signal: AbortSignal) => servidor(page));
    const { result, rerender } = renderHook(
      ({ filtro }) =>
        usePaginado(
          useCallback((page: number, signal: AbortSignal) => api(filtro, page, signal), [filtro]),
        ),
      { initialProps: { filtro: 'todos' } },
    );
    await waitFor(() => expect(result.current.estado.status).toBe('ok'));
    act(() => result.current.irA(3));
    await waitFor(() => expect(api).toHaveBeenLastCalledWith('todos', 3, expect.any(AbortSignal)));

    rerender({ filtro: 'habilitados' });

    await waitFor(() =>
      expect(api).toHaveBeenLastCalledWith('habilitados', 1, expect.any(AbortSignal)),
    );
  });

  it('con otra consulta muestra "cargando": no deja a la vista resultados del filtro anterior', async () => {
    const api = vi.fn((filtro: string, page: number, _signal: AbortSignal) =>
      filtro === 'todos' ? servidor(page) : new Promise<Page<string>>(() => {}),
    );
    const { result, rerender } = renderHook(
      ({ filtro }) =>
        usePaginado(
          useCallback((page: number, signal: AbortSignal) => api(filtro, page, signal), [filtro]),
        ),
      { initialProps: { filtro: 'todos' } },
    );
    await waitFor(() => expect(result.current.estado.status).toBe('ok'));

    rerender({ filtro: 'habilitados' });

    expect(result.current.estado).toEqual({ status: 'cargando' });
  });

  it('si la página pedida ya no existe (quedan menos filas), muestra la última', async () => {
    const cargar = vi.fn(servidor);
    const { result } = renderHook(() => usePaginado(cargar));
    await waitFor(() => expect(result.current.estado.status).toBe('ok'));

    act(() => result.current.irA(7));

    await waitFor(() =>
      expect(result.current.estado).toEqual({
        status: 'ok',
        pagina: PAGINAS[2],
        actualizando: false,
      }),
    );
    expect(cargar.mock.calls.map(([page]) => page)).toEqual([1, 7, 3]);
  });

  it('recargar vuelve a pedir la misma página', async () => {
    const cargar = vi.fn(servidor);
    const { result } = renderHook(() => usePaginado(cargar));
    await waitFor(() => expect(result.current.estado.status).toBe('ok'));
    act(() => result.current.irA(2));
    await waitFor(() => expect(cargar).toHaveBeenCalledTimes(2));

    act(() => result.current.recargar());

    await waitFor(() => expect(cargar).toHaveBeenCalledTimes(3));
    expect(cargar).toHaveBeenLastCalledWith(2, expect.any(AbortSignal));
  });

  it('actualizar cambia los elementos mostrados sin volver a pedirlos', async () => {
    const cargar = vi.fn(servidor);
    const { result } = renderHook(() => usePaginado(cargar));
    await waitFor(() => expect(result.current.estado.status).toBe('ok'));

    act(() => result.current.actualizar((items) => items.map((i) => i.toUpperCase())));

    expect(result.current.estado).toMatchObject({ status: 'ok', pagina: { items: ['A', 'B'] } });
    expect(cargar).toHaveBeenCalledTimes(1);
  });

  it('muestra el mensaje si la consulta falla', async () => {
    const cargar = vi.fn(() => Promise.reject(new Error('Falló el servidor')));
    const { result } = renderHook(() => usePaginado(cargar));

    await waitFor(() =>
      expect(result.current.estado).toEqual({ status: 'error', mensaje: 'Falló el servidor' }),
    );
  });
});
