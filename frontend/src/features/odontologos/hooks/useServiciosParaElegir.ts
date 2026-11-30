import { useEffect, useState } from 'react';
import { servicesApi } from '@/api/endpoints/services';
import type { ServiceResponse } from '@/api/types';

// Servicios para filtros y casillas de selección: el catálogo completo, recorriendo sus páginas.
// El backend decide cuáles ve cada rol (el ADMIN también recibe los deshabilitados, para poder
// asignarlos).
export function useServiciosParaElegir() {
  const [servicios, setServicios] = useState<ServiceResponse[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    servicesApi
      .todos(controller.signal)
      .then((lista) => {
        if (!controller.signal.aborted) setServicios(lista);
      })
      .catch((err: Error) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, []);

  return { servicios, error };
}
