import type { Page } from '@/api/types';

export type EstadoPaginado<T> =
  | { status: 'cargando' }
  | { status: 'ok'; pagina: Page<T>; actualizando: boolean }
  | { status: 'error'; mensaje: string };

export function usePaginado<T>(_cargar: (page: number, signal: AbortSignal) => Promise<Page<T>>): {
  estado: EstadoPaginado<T>;
  irA: (page: number) => void;
  recargar: () => void;
  actualizar: (cambio: (items: T[]) => T[]) => void;
} {
  throw new Error('sin implementar');
}
