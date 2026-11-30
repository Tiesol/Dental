import { useCallback, useEffect, useState } from 'react';
import type { Page } from '@/api/types';
import type { Carga } from './useCarga';

export type EstadoPaginado<T> =
  | { status: 'cargando' }
  | { status: 'ok'; pagina: Page<T>; actualizando: boolean }
  | { status: 'error'; mensaje: string };

type Consulta<T> = (page: number, signal: AbortSignal) => Promise<Page<T>>;

// Listado paginado con estado de carga. `cargar` debe venir de useCallback y depender de los
// filtros: si cambia, se vuelve a la primera página y se muestra "cargando", como en useCarga.
// Mientras llega otra página de la misma consulta (o una recarga) se sigue mostrando la anterior
// con `actualizando`: la tabla no parpadea y los botones de paginación no pierden el foco.
// `actualizar` cambia lo mostrado sin volver a pedirlo (p. ej. con la respuesta de un PATCH).
export function usePaginado<T>(cargar: Consulta<T>) {
  const [navegacion, setNavegacion] = useState({ cargar, page: 1 });
  const [version, setVersion] = useState(0);
  const [resultado, setResultado] = useState<{
    cargar: Consulta<T>;
    page: number;
    version: number;
    carga: Carga<Page<T>>;
  } | null>(null);

  // La página elegida vale para la consulta con la que se eligió; con otra se empieza en la 1.
  const page = navegacion.cargar === cargar ? navegacion.page : 1;

  useEffect(() => {
    const controller = new AbortController();
    cargar(page, controller.signal)
      .then((datos) => {
        if (controller.signal.aborted) return;
        if (datos.items.length === 0 && datos.totalPages > 0 && page > datos.totalPages) {
          // La página ya no existe (quedan menos filas que antes): se muestra la última.
          setNavegacion({ cargar, page: datos.totalPages });
          return;
        }
        setResultado({ cargar, page, version, carga: { status: 'ok', datos } });
      })
      .catch((err: Error) => {
        if (!controller.signal.aborted) {
          setResultado({ cargar, page, version, carga: { status: 'error', mensaje: err.message } });
        }
      });
    return () => controller.abort();
  }, [cargar, page, version]);

  const irA = useCallback((nueva: number) => setNavegacion({ cargar, page: nueva }), [cargar]);

  const recargar = useCallback(() => setVersion((actual) => actual + 1), []);

  const actualizar = useCallback((cambio: (items: T[]) => T[]) => {
    setResultado((actual) =>
      actual?.carga.status === 'ok'
        ? {
            ...actual,
            carga: {
              status: 'ok',
              datos: { ...actual.carga.datos, items: cambio(actual.carga.datos.items) },
            },
          }
        : actual,
    );
  }, []);

  return { estado: estadoVisible(resultado, cargar, page, version), irA, recargar, actualizar };
}

function estadoVisible<T>(
  resultado: { cargar: Consulta<T>; page: number; version: number; carga: Carga<Page<T>> } | null,
  cargar: Consulta<T>,
  page: number,
  version: number,
): EstadoPaginado<T> {
  const vigente =
    resultado !== null &&
    resultado.cargar === cargar &&
    resultado.page === page &&
    resultado.version === version;
  if (vigente) {
    return resultado.carga.status === 'ok'
      ? { status: 'ok', pagina: resultado.carga.datos, actualizando: false }
      : resultado.carga;
  }
  if (resultado?.cargar === cargar && resultado.carga.status === 'ok') {
    return { status: 'ok', pagina: resultado.carga.datos, actualizando: true };
  }
  return { status: 'cargando' };
}
