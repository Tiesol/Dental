// Paginación de los listados de la API. Funciones puras: no dependen de Nest ni de Prisma.

export const DEFAULT_LIMIT = 10;
export const MAX_LIMIT = 100;
// Tope de página para que el desplazamiento nunca salga de los enteros seguros.
export const MAX_PAGE = 10_000;

// La primera página es la 1.
export type PageRequest = { page: number; limit: number };

export type Page<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

// Cuántas filas se saltan para llegar a la página pedida.
export function offsetOf({ page, limit }: PageRequest): number {
  return (page - 1) * limit;
}

// Sin resultados no hay páginas; una página posterior a la última llega vacía, no es un error.
export function toPage<T>(items: T[], total: number, { page, limit }: PageRequest): Page<T> {
  return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
}

// Para listas que ya están en memoria, como las citas de un paciente filtradas en el dominio.
export function paginate<T>(items: T[], request: PageRequest): Page<T> {
  const desde = offsetOf(request);
  return toPage(items.slice(desde, desde + request.limit), items.length, request);
}

export function mapPage<T, U>(page: Page<T>, fn: (item: T) => U): Page<U> {
  return { ...page, items: page.items.map(fn) };
}
