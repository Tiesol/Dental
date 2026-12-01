import type { Page } from '@/api/types';
import { Button } from './Button';

type Props = {
  page: Omit<Page<unknown>, 'items'>;
  onChange: (page: number) => void;
  // Mientras llega otra página no se puede pedir una más.
  loading?: boolean;
  // Nombre de la navegación: distinto si hay más de una lista en la pantalla.
  label?: string;
};

// Controles de un listado paginado: qué filas se ven, de cuántas, y anterior/siguiente.
// Los botones usan aria-disabled en vez de disabled: un botón deshabilitado pierde el foco y quien
// navega con teclado tendría que volver a buscarlo tras cada cambio de página.
export function Pagination({
  page: current,
  onChange,
  loading = false,
  label = 'Paginación',
}: Props) {
  const { total, page, limit, totalPages } = current;
  if (total === 0) return null;

  const from = (page - 1) * limit + 1;
  const until = Math.min(page * limit, total);
  const canGoBack = !loading && page > 1;
  const canGoForward = !loading && page < totalPages;

  return (
    <nav className="paginacion" aria-label={label}>
      <p className="paginacion-resumen muted" aria-live="polite">
        Mostrando {from}–{until} de {total}
      </p>
      {totalPages > 1 && (
        <div className="paginacion-controles">
          <Button
            variant="secondary"
            aria-disabled={!canGoBack}
            onClick={() => canGoBack && onChange(page - 1)}
          >
            Anterior
          </Button>
          <span className="paginacion-pagina">
            Página {page} de {totalPages}
          </span>
          <Button
            variant="secondary"
            aria-disabled={!canGoForward}
            onClick={() => canGoForward && onChange(page + 1)}
          >
            Siguiente
          </Button>
        </div>
      )}
    </nav>
  );
}
