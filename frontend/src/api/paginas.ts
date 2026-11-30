import type { Page } from './types';

// Máximo de filas por página que acepta el backend.
export const LIMITE_MAXIMO = 100;

// Junta todas las páginas de un listado, para selectores y casillas que necesitan la lista
// completa. Pide una página a la vez hasta la última; si una falla, falla todo.
export async function todasLasPaginas<T>(pedir: (page: number) => Promise<Page<T>>): Promise<T[]> {
  const todos: T[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const pagina = await pedir(page);
    todos.push(...pagina.items);
    totalPages = pagina.totalPages;
    page += 1;
  } while (page <= totalPages);
  return todos;
}

// Ruta con los parámetros que tienen valor: se omiten los undefined y los textos vacíos.
export function conQuery(
  ruta: string,
  params: Record<string, string | number | boolean | undefined>,
): string {
  const query = new URLSearchParams(
    Object.entries(params)
      .filter(([, valor]) => valor !== undefined && valor !== '')
      .map(([clave, valor]) => [clave, String(valor)]),
  ).toString();
  return query ? `${ruta}?${query}` : ruta;
}
