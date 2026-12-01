import type { Hallazgo, Superficie, TipoDeHallazgo } from '@/api/types';
import { PIEZAS_INFERIORES, PIEZAS_SUPERIORES, describirPieza } from '../lib/fdi';

type Props = {
  hallazgos: Hallazgo[];
  // Con onElegirPieza cada pieza es un botón (editor); sin él, una imagen con su descripción.
  piezaElegida?: number | null;
  onElegirPieza?: (pieza: number) => void;
};

// Prioridad al pintar una superficie con más de un hallazgo: lo pendiente de tratar primero.
const PINTURA_DE_SUPERFICIE: TipoDeHallazgo[] = ['CARIES', 'OBTURACION', 'SELLANTE'];

const ABREVIATURAS: Partial<Record<TipoDeHallazgo, string>> = {
  FRACTURA: 'FRA',
  CORONA: 'COR',
  ENDODONCIA: 'END',
  IMPLANTE: 'IMP',
  AUSENTE: 'AUS',
  EXTRACCION_INDICADA: 'EXT',
};

// Cuadrado clásico de cinco superficies. Vestibular hacia afuera de la boca (arriba en la arcada
// superior, abajo en la inferior) y mesial hacia la línea media.
const ZONAS = {
  arriba: '4,4 36,4 26,14 14,14',
  abajo: '4,36 36,36 26,26 14,26',
  izquierda: '4,4 14,14 14,26 4,36',
  derecha: '36,4 26,14 26,26 36,36',
  centro: '14,14 26,14 26,26 14,26',
} as const;

function superficiesEnPantalla(pieza: number): Record<keyof typeof ZONAS, Superficie> {
  const cuadrante = Math.floor(pieza / 10);
  const superior = cuadrante === 1 || cuadrante === 2;
  const ladoDerechoDelPaciente = cuadrante === 1 || cuadrante === 4;
  return {
    arriba: superior ? 'VESTIBULAR' : 'LINGUAL',
    abajo: superior ? 'LINGUAL' : 'VESTIBULAR',
    izquierda: ladoDerechoDelPaciente ? 'DISTAL' : 'MESIAL',
    derecha: ladoDerechoDelPaciente ? 'MESIAL' : 'DISTAL',
    centro: 'OCLUSAL',
  };
}

function Pieza({ pieza, hallazgos }: { pieza: number; hallazgos: Hallazgo[] }) {
  const propios = hallazgos.filter((h) => h.pieza === pieza);
  const tiene = (tipo: TipoDeHallazgo) => propios.some((h) => h.tipo === tipo);
  const pintura = (superficie: Superficie) =>
    PINTURA_DE_SUPERFICIE.find((tipo) =>
      propios.some((h) => h.superficie === superficie && h.tipo === tipo),
    );
  const zonas = superficiesEnPantalla(pieza);
  const marcas = propios.flatMap((h) => ABREVIATURAS[h.tipo] ?? []);

  return (
    <>
      <span className="pieza-numero">{pieza}</span>
      <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">
        {(Object.keys(ZONAS) as (keyof typeof ZONAS)[]).map((zona) => {
          const tipo = pintura(zonas[zona]);
          return (
            <polygon
              key={zona}
              points={ZONAS[zona]}
              className={tipo ? `superficie superficie-${tipo.toLowerCase()}` : 'superficie'}
            />
          );
        })}
        {tiene('CORONA') && <circle cx="20" cy="20" r="18" className="marca marca-corona" />}
        {tiene('ENDODONCIA') && <line x1="20" y1="2" x2="20" y2="38" className="marca" />}
        {(tiene('AUSENTE') || tiene('EXTRACCION_INDICADA')) && (
          <path
            d="M6 6 L34 34 M34 6 L6 34"
            className={tiene('AUSENTE') ? 'marca' : 'marca marca-extraccion'}
          />
        )}
      </svg>
      <span className="pieza-marcas">{marcas.join(' ')}</span>
    </>
  );
}

export function OdontogramaGrafico({ hallazgos, piezaElegida = null, onElegirPieza }: Props) {
  const arcada = (piezas: number[], nombre: string) => (
    <div className="odontograma-arcada" role="group" aria-label={nombre}>
      {piezas.map((pieza) => {
        const descripcion = describirPieza(pieza, hallazgos);
        const ausente = hallazgos.some((h) => h.pieza === pieza && h.tipo === 'AUSENTE');
        const clase = `pieza${ausente ? ' pieza-ausente' : ''}`;
        return onElegirPieza ? (
          <button
            key={pieza}
            type="button"
            className={clase}
            aria-label={descripcion}
            aria-pressed={piezaElegida === pieza}
            onClick={() => onElegirPieza(pieza)}
          >
            <Pieza pieza={pieza} hallazgos={hallazgos} />
          </button>
        ) : (
          <div key={pieza} className={clase} role="img" aria-label={descripcion}>
            <Pieza pieza={pieza} hallazgos={hallazgos} />
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="odontograma">
      <div className="odontograma-boca">
        {arcada(PIEZAS_SUPERIORES, 'Arcada superior')}
        {arcada(PIEZAS_INFERIORES, 'Arcada inferior')}
      </div>
      <ul className="odontograma-leyenda" aria-label="Leyenda">
        <li>
          <span className="muestra superficie-caries" aria-hidden="true" /> Caries
        </li>
        <li>
          <span className="muestra superficie-obturacion" aria-hidden="true" /> Obturación
        </li>
        <li>
          <span className="muestra superficie-sellante" aria-hidden="true" /> Sellante
        </li>
        <li>FRA fractura · COR corona · END endodoncia · IMP implante</li>
        <li>AUS ausente · EXT extracción indicada</li>
      </ul>
    </div>
  );
}
