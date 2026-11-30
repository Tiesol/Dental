import type { Page } from '@/api/types';

type Props = {
  pagina: Omit<Page<unknown>, 'items'>;
  onCambiar: (page: number) => void;
  cargando?: boolean;
  etiqueta?: string;
};

export function Paginacion(_props: Props) {
  return null;
}
