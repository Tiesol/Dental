import type { Page } from '@/api/types';
import { Button } from './Button';

type Props = {
  pagina: Omit<Page<unknown>, 'items'>;
  onCambiar: (page: number) => void;
  // Mientras llega otra página no se puede pedir una más.
  cargando?: boolean;
  // Nombre de la navegación: distinto si hay más de una lista en la pantalla.
  etiqueta?: string;
};

// Controles de un listado paginado: qué filas se ven, de cuántas, y anterior/siguiente.
// Los botones usan aria-disabled en vez de disabled: un botón deshabilitado pierde el foco y quien
// navega con teclado tendría que volver a buscarlo tras cada cambio de página.
export function Paginacion({
  pagina,
  onCambiar,
  cargando = false,
  etiqueta = 'Paginación',
}: Props) {
  const { total, page, limit, totalPages } = pagina;
  if (total === 0) return null;

  const desde = (page - 1) * limit + 1;
  const hasta = Math.min(page * limit, total);
  const puedeRetroceder = !cargando && page > 1;
  const puedeAvanzar = !cargando && page < totalPages;

  return (
    <nav className="paginacion" aria-label={etiqueta}>
      <p className="paginacion-resumen muted" aria-live="polite">
        Mostrando {desde}–{hasta} de {total}
      </p>
      {totalPages > 1 && (
        <div className="paginacion-controles">
          <Button
            variant="secondary"
            aria-disabled={!puedeRetroceder}
            onClick={() => puedeRetroceder && onCambiar(page - 1)}
          >
            Anterior
          </Button>
          <span className="paginacion-pagina">
            Página {page} de {totalPages}
          </span>
          <Button
            variant="secondary"
            aria-disabled={!puedeAvanzar}
            onClick={() => puedeAvanzar && onCambiar(page + 1)}
          >
            Siguiente
          </Button>
        </div>
      )}
    </nav>
  );
}
