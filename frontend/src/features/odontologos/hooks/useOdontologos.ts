import { useCallback } from 'react';
import { dentistsApi } from '@/api/endpoints/dentists';
import type { DentistPublicResponse } from '@/api/types';
import { usePaginado } from '@/shared/hooks/usePaginado';

// Odontólogos que aceptan citas (vista del paciente), por páginas y opcionalmente solo los que
// realizan un servicio. Al cambiar el filtro se vuelve a la primera página.
export function useOdontologos(serviceId?: string) {
  const cargar = useCallback(
    (page: number, signal: AbortSignal) => dentistsApi.listar({ page, serviceId }, signal),
    [serviceId],
  );
  return usePaginado<DentistPublicResponse>(cargar);
}
