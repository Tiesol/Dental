import { useCallback } from 'react';
import { usersApi } from '@/api/endpoints/users';
import type { Role, UserDetail } from '@/api/types';
import { usePagination } from '@/shared/hooks/usePagination';

type Filters = { role?: Role; q?: string };

// Listado de usuarios para el ADMIN, por páginas. El rol y la búsqueda los aplica el backend, así
// el total coincide con lo que se puede recorrer. changeStatus actualiza la fila con la respuesta
// y devuelve el mensaje de error o null.
export function useUsers({ role, q }: Filters) {
  const load = useCallback(
    (page: number, signal: AbortSignal) => usersApi.list({ page, role, q }, signal),
    [role, q],
  );
  const { state, goTo, update } = usePagination<UserDetail>(load);

  const changeStatus = useCallback(
    async (id: string, newValue: boolean): Promise<string | null> => {
      try {
        const updated = await usersApi.changeStatus(id, newValue);
        update((users) => users.map((u) => (u.id === id ? updated : u)));
        return null;
      } catch (err) {
        return (err as Error).message;
      }
    },
    [update],
  );

  return { state, goTo, changeStatus };
}
