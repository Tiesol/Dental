import { useCallback } from 'react';
import { servicesApi } from '@/api/endpoints/services';
import type { ServiceResponse } from '@/api/types';
import { usePagination } from '@/shared/hooks/usePagination';

// Catálogo de servicios por páginas. El backend decide qué ve cada rol (el paciente, solo los
// habilitados) y aplica el filtro de estado del ADMIN. changeStatus (solo ADMIN) actualiza la
// fila con la respuesta y devuelve el mensaje de error o null.
export function useServices(active?: boolean) {
  const load = useCallback(
    (page: number, signal: AbortSignal) => servicesApi.list({ page, activo: active }, signal),
    [active],
  );
  const { state, goTo, update } = usePagination<ServiceResponse>(load);

  const changeStatus = useCallback(
    async (id: string, newValue: boolean): Promise<string | null> => {
      try {
        const updated = await servicesApi.changeStatus(id, newValue);
        update((services) => services.map((s) => (s.id === id ? updated : s)));
        return null;
      } catch (err) {
        return (err as Error).message;
      }
    },
    [update],
  );

  return { state, goTo, changeStatus };
}
