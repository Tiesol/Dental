import type { Page } from './types';

// Máximo de filas por página que acepta el backend.
export const MAX_LIMIT = 100;

// Junta todas las páginas de un listado, para selectores y casillas que necesitan la lista
// completa. Pide una página a la vez hasta la última; si una falla, falla todo.
export async function fetchAllPages<T>(
  fetchPage: (page: number) => Promise<Page<T>>,
): Promise<T[]> {
  const all: T[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const current = await fetchPage(page);
    all.push(...current.items);
    totalPages = current.totalPages;
    page += 1;
  } while (page <= totalPages);
  return all;
}

// Ruta con los parámetros que tienen valor: se omiten los undefined y los textos vacíos.
export function withQuery(
  path: string,
  params: Record<string, string | number | boolean | undefined>,
): string {
  const query = new URLSearchParams(
    Object.entries(params)
      .filter(([, value]) => value !== undefined && value !== '')
      .map(([key, value]) => [key, String(value)]),
  ).toString();
  return query ? `${path}?${query}` : path;
}
