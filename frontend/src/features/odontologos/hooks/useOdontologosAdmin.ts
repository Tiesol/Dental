import { useCallback } from 'react';
import { dentistsApi } from '@/api/endpoints/dentists';
import type { DentistAdminResponse } from '@/api/types';
import { usePaginado } from '@/shared/hooks/usePaginado';

// Listado para el ADMIN por páginas, con habilitar/deshabilitar en línea: la fila se actualiza con
// la respuesta, sin volver a pedir la página. cambiarEstado devuelve el mensaje de error o null.
export function useOdontologosAdmin() {
  const cargar = useCallback(
    (page: number, signal: AbortSignal) => dentistsApi.listarAdmin({ page }, signal),
    [],
  );
  const { estado, irA, actualizar } = usePaginado<DentistAdminResponse>(cargar);

  const cambiarEstado = useCallback(
    async (id: string, nuevo: boolean): Promise<string | null> => {
      try {
        const actualizado = await dentistsApi.cambiarEstado(id, nuevo);
        actualizar((odontologos) => odontologos.map((d) => (d.id === id ? actualizado : d)));
        return null;
      } catch (err) {
        return (err as Error).message;
      }
    },
    [actualizar],
  );

  return { estado, irA, cambiarEstado };
}
