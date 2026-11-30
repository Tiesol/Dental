import { useCallback } from 'react';
import { usersApi } from '@/api/endpoints/users';
import type { Role, UserDetail } from '@/api/types';
import { usePaginado } from '@/shared/hooks/usePaginado';

type Filtros = { role?: Role; q?: string };

// Listado de usuarios para el ADMIN, por páginas. El rol y la búsqueda los aplica el backend, así
// el total coincide con lo que se puede recorrer. cambiarEstado actualiza la fila con la respuesta
// y devuelve el mensaje de error o null.
export function useUsuarios({ role, q }: Filtros) {
  const cargar = useCallback(
    (page: number, signal: AbortSignal) => usersApi.listar({ page, role, q }, signal),
    [role, q],
  );
  const { estado, irA, actualizar } = usePaginado<UserDetail>(cargar);

  const cambiarEstado = useCallback(
    async (id: string, nuevo: boolean): Promise<string | null> => {
      try {
        const actualizado = await usersApi.cambiarEstado(id, nuevo);
        actualizar((usuarios) => usuarios.map((u) => (u.id === id ? actualizado : u)));
        return null;
      } catch (err) {
        return (err as Error).message;
      }
    },
    [actualizar],
  );

  return { estado, irA, cambiarEstado };
}
