import { useCallback } from 'react';
import { dentistsApi } from '@/api/endpoints/dentists';
import type { DentistPublicResponse } from '@/api/types';
import { usePagination } from '@/shared/hooks/usePagination';

// Odontólogos que aceptan citas (vista del paciente), por páginas y opcionalmente solo los que
// realizan un servicio. Al cambiar el filtro se vuelve a la primera página.
export function useDentists(serviceId?: string) {
  const load = useCallback(
    (page: number, signal: AbortSignal) => dentistsApi.list({ page, serviceId }, signal),
    [serviceId],
  );
  return usePagination<DentistPublicResponse>(load);
}
