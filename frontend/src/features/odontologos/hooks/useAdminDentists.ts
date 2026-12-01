import { useCallback } from 'react';
import { dentistsApi } from '@/api/endpoints/dentists';
import type { DentistAdminResponse } from '@/api/types';
import { usePagination } from '@/shared/hooks/usePagination';

// Listado para el ADMIN por páginas, con habilitar/deshabilitar en línea: la fila se actualiza con
// la respuesta, sin volver a pedir la página. changeStatus devuelve el mensaje de error o null.
export function useAdminDentists() {
  const load = useCallback(
    (page: number, signal: AbortSignal) => dentistsApi.listAdmin({ page }, signal),
    [],
  );
  const { state, goTo, update } = usePagination<DentistAdminResponse>(load);

  const changeStatus = useCallback(
    async (id: string, newValue: boolean): Promise<string | null> => {
      try {
        const updated = await dentistsApi.changeStatus(id, newValue);
        update((dentists) => dentists.map((d) => (d.id === id ? updated : d)));
        return null;
      } catch (err) {
        return (err as Error).message;
      }
    },
    [update],
  );

  return { state, goTo, changeStatus };
}
