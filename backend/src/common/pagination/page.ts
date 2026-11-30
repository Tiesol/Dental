// Paginación de los listados de la API. Funciones puras: no dependen de Nest ni de Prisma.

export const DEFAULT_LIMIT = 10;
export const MAX_LIMIT = 100;
export const MAX_PAGE = 10_000;

export type PageRequest = { page: number; limit: number };

export type Page<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export function offsetOf(_request: PageRequest): number {
  throw new Error('sin implementar');
}

export function toPage<T>(_items: T[], _total: number, _request: PageRequest): Page<T> {
  throw new Error('sin implementar');
}

export function paginate<T>(_items: T[], _request: PageRequest): Page<T> {
  throw new Error('sin implementar');
}

export function mapPage<T, U>(_page: Page<T>, _fn: (item: T) => U): Page<U> {
  throw new Error('sin implementar');
}
