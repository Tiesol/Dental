import type { Page } from './types';

export const LIMITE_MAXIMO = 100;

export function todasLasPaginas<T>(_pedir: (page: number) => Promise<Page<T>>): Promise<T[]> {
  throw new Error('sin implementar');
}

export function conQuery(
  _ruta: string,
  _params: Record<string, string | number | boolean | undefined>,
): string {
  throw new Error('sin implementar');
}
