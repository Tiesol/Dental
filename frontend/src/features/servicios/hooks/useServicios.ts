import { useCallback } from 'react';
import { servicesApi } from '@/api/endpoints/services';
import type { ServiceResponse } from '@/api/types';
import { usePaginado } from '@/shared/hooks/usePaginado';

// Catálogo de servicios por páginas. El backend decide qué ve cada rol (el paciente, solo los
// habilitados) y aplica el filtro de estado del ADMIN. cambiarEstado (solo ADMIN) actualiza la
// fila con la respuesta y devuelve el mensaje de error o null.
export function useServicios(activo?: boolean) {
  const cargar = useCallback(
    (page: number, signal: AbortSignal) => servicesApi.listar({ page, activo }, signal),
    [activo],
  );
  const { estado, irA, actualizar } = usePaginado<ServiceResponse>(cargar);

  const cambiarEstado = useCallback(
    async (id: string, nuevo: boolean): Promise<string | null> => {
      try {
        const actualizado = await servicesApi.cambiarEstado(id, nuevo);
        actualizar((servicios) => servicios.map((s) => (s.id === id ? actualizado : s)));
        return null;
      } catch (err) {
        return (err as Error).message;
      }
    },
    [actualizar],
  );

  return { estado, irA, cambiarEstado };
}
