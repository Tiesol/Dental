import { useCallback, useEffect, useState } from 'react';
import type { Page } from '@/api/types';
import type { LoadState } from './useLoader';

export type PagedState<T> =
  | { status: 'cargando' }
  | { status: 'ok'; page: Page<T>; refreshing: boolean }
  | { status: 'error'; message: string };

type Query<T> = (page: number, signal: AbortSignal) => Promise<Page<T>>;

type Result<T> = { load: Query<T>; page: number; version: number; state: LoadState<Page<T>> };

// Listado paginado con estado de carga. `load` debe venir de useCallback y depender de los
// filtros: si cambia, se vuelve a la primera página y se muestra "cargando", como en useLoader.
// Mientras llega otra página de la misma consulta (o una recarga) se sigue mostrando la anterior
// con `refreshing`: la tabla no parpadea y los botones de paginación no pierden el foco.
// `update` cambia lo mostrado sin volver a pedirlo (p. ej. con la respuesta de un PATCH).
export function usePagination<T>(load: Query<T>) {
  const [navigation, setNavigation] = useState({ load, page: 1 });
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);

  // La página elegida vale para la consulta con la que se eligió; con otra se empieza en la 1.
  const page = navigation.load === load ? navigation.page : 1;

  useEffect(() => {
    const controller = new AbortController();
    load(page, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        if (data.items.length === 0 && data.totalPages > 0 && page > data.totalPages) {
          // La página ya no existe (quedan menos filas que antes): se muestra la última.
          setNavigation({ load, page: data.totalPages });
          return;
        }
        setResult({ load, page, version, state: { status: 'ok', data } });
      })
      .catch((err: Error) => {
        if (!controller.signal.aborted) {
          setResult({ load, page, version, state: { status: 'error', message: err.message } });
        }
      });
    return () => controller.abort();
  }, [load, page, version]);

  const goTo = useCallback((target: number) => setNavigation({ load, page: target }), [load]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);

  const update = useCallback((change: (items: T[]) => T[]) => {
    setResult((current) =>
      current?.state.status === 'ok'
        ? {
            ...current,
            state: {
              status: 'ok',
              data: { ...current.state.data, items: change(current.state.data.items) },
            },
          }
        : current,
    );
  }, []);

  return { state: visibleState(result, load, page, version), goTo, reload, update };
}

function visibleState<T>(
  result: Result<T> | null,
  load: Query<T>,
  page: number,
  version: number,
): PagedState<T> {
  const current =
    result !== null && result.load === load && result.page === page && result.version === version;
  if (current) {
    return result.state.status === 'ok'
      ? { status: 'ok', page: result.state.data, refreshing: false }
      : result.state;
  }
  if (result?.load === load && result.state.status === 'ok') {
    return { status: 'ok', page: result.state.data, refreshing: true };
  }
  return { status: 'cargando' };
}
