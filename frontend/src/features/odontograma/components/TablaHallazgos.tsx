import type { Finding } from '@/api/types';
import { Button } from '@/shared/components/Button';
import { describeFinding, findingLabel, surfaceLabel } from '../lib/fdi';

type Props = { findings: Finding[]; onRemove?: (finding: Finding) => void };

// Los mismos hallazgos del gráfico, en texto: se leen sin depender del color.
export function TablaHallazgos({ findings, onRemove }: Props) {
  if (findings.length === 0) {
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
            {onRemove && (
              <th scope="col">
                <span className="sr-only">Acciones</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {findings.map((f) => (
            <tr key={`${f.pieza}-${f.superficie}-${f.tipo}`}>
              <td>{f.pieza}</td>
              <td>{findingLabel(f.tipo)}</td>
              <td>{f.superficie ? surfaceLabel(f.superficie) : 'Pieza completa'}</td>
              {onRemove && (
                <td>
                  <Button
                    variant="ghost"
                    aria-label={`Quitar ${describeFinding(f)} de la pieza ${f.pieza}`}
                    onClick={() => onRemove(f)}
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
