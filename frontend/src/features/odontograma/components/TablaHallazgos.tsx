import type { Hallazgo } from '@/api/types';
import { Button } from '@/shared/components/Button';
import { describirHallazgo, etiquetaHallazgo, etiquetaSuperficie } from '../lib/fdi';

type Props = { hallazgos: Hallazgo[]; onQuitar?: (hallazgo: Hallazgo) => void };

// Los mismos hallazgos del gráfico, en texto: se leen sin depender del color.
export function TablaHallazgos({ hallazgos, onQuitar }: Props) {
  if (hallazgos.length === 0) {
    return <p className="muted">Sin hallazgos: todas las piezas están sanas.</p>;
  }
  return (
    <div className="table-scroll">
      <table aria-label="Hallazgos">
        <thead>
          <tr>
            <th scope="col">Pieza</th>
            <th scope="col">Hallazgo</th>
            <th scope="col">Superficie</th>
            {onQuitar && (
              <th scope="col">
                <span className="sr-only">Acciones</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {hallazgos.map((h) => (
            <tr key={`${h.pieza}-${h.superficie}-${h.tipo}`}>
              <td>{h.pieza}</td>
              <td>{etiquetaHallazgo(h.tipo)}</td>
              <td>{h.superficie ? etiquetaSuperficie(h.superficie) : 'Pieza completa'}</td>
              {onQuitar && (
                <td>
                  <Button
                    variant="ghost"
                    aria-label={`Quitar ${describirHallazgo(h)} de la pieza ${h.pieza}`}
                    onClick={() => onQuitar(h)}
                  >
                    Quitar
                  </Button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
