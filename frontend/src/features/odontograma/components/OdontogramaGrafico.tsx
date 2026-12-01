import type { Finding, FindingType, Surface } from '@/api/types';
import { LOWER_TEETH, UPPER_TEETH, describeTooth } from '../lib/fdi';

type Props = {
  findings: Finding[];
  // Con onSelectTooth cada pieza es un botón (editor); sin él, una imagen con su descripción.
  selectedTooth?: number | null;
  onSelectTooth?: (tooth: number) => void;
};

// Prioridad al pintar una superficie con más de un hallazgo: lo pendiente de tratar primero.
const SURFACE_PAINT: FindingType[] = ['CARIES', 'OBTURACION', 'SELLANTE'];

const ABBREVIATIONS: Partial<Record<FindingType, string>> = {
  FRACTURA: 'FRA',
  CORONA: 'COR',
  ENDODONCIA: 'END',
  IMPLANTE: 'IMP',
  AUSENTE: 'AUS',
  EXTRACCION_INDICADA: 'EXT',
};

// Cuadrado clásico de cinco superficies. Vestibular hacia afuera de la boca (arriba en la arcada
// superior, abajo en la inferior) y mesial hacia la línea media.
const ZONES = {
  top: '4,4 36,4 26,14 14,14',
  bottom: '4,36 36,36 26,26 14,26',
  left: '4,4 14,14 14,26 4,36',
  right: '36,4 26,14 26,26 36,36',
  center: '14,14 26,14 26,26 14,26',
} as const;

function screenSurfaces(tooth: number): Record<keyof typeof ZONES, Surface> {
  const quadrant = Math.floor(tooth / 10);
  const upper = quadrant === 1 || quadrant === 2;
  const patientRightSide = quadrant === 1 || quadrant === 4;
  return {
    top: upper ? 'VESTIBULAR' : 'LINGUAL',
    bottom: upper ? 'LINGUAL' : 'VESTIBULAR',
    left: patientRightSide ? 'DISTAL' : 'MESIAL',
    right: patientRightSide ? 'MESIAL' : 'DISTAL',
    center: 'OCLUSAL',
  };
}

function Tooth({ tooth, findings }: { tooth: number; findings: Finding[] }) {
  const own = findings.filter((f) => f.pieza === tooth);
  const has = (type: FindingType) => own.some((f) => f.tipo === type);
  const paint = (surface: Surface) =>
    SURFACE_PAINT.find((type) => own.some((f) => f.superficie === surface && f.tipo === type));
  const zones = screenSurfaces(tooth);
  const marks = own.flatMap((f) => ABBREVIATIONS[f.tipo] ?? []);

  return (
    <>
      <span className="pieza-numero">{tooth}</span>
      <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">
        {(Object.keys(ZONES) as (keyof typeof ZONES)[]).map((zone) => {
          const type = paint(zones[zone]);
          return (
            <polygon
              key={zone}
              points={ZONES[zone]}
              className={type ? `superficie superficie-${type.toLowerCase()}` : 'superficie'}
            />
          );
        })}
        {has('CORONA') && <circle cx="20" cy="20" r="18" className="marca marca-corona" />}
        {has('ENDODONCIA') && <line x1="20" y1="2" x2="20" y2="38" className="marca" />}
        {(has('AUSENTE') || has('EXTRACCION_INDICADA')) && (
          <path
            d="M6 6 L34 34 M34 6 L6 34"
            className={has('AUSENTE') ? 'marca' : 'marca marca-extraccion'}
          />
        )}
      </svg>
      <span className="pieza-marcas">{marks.join(' ')}</span>
    </>
  );
}

export function OdontogramaGrafico({ findings, selectedTooth = null, onSelectTooth }: Props) {
  const arch = (teeth: number[], name: string) => (
    <div className="odontograma-arcada" role="group" aria-label={name}>
      {teeth.map((tooth) => {
        const description = describeTooth(tooth, findings);
        const absent = findings.some((f) => f.pieza === tooth && f.tipo === 'AUSENTE');
        const cssClass = `pieza${absent ? ' pieza-ausente' : ''}`;
        return onSelectTooth ? (
          <button
            key={tooth}
            type="button"
            className={cssClass}
            aria-label={description}
            aria-pressed={selectedTooth === tooth}
            onClick={() => onSelectTooth(tooth)}
          >
            <Tooth tooth={tooth} findings={findings} />
          </button>
        ) : (
          <div key={tooth} className={cssClass} role="img" aria-label={description}>
            <Tooth tooth={tooth} findings={findings} />
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="odontograma">
      <div className="odontograma-boca">
        {arch(UPPER_TEETH, 'Arcada superior')}
        {arch(LOWER_TEETH, 'Arcada inferior')}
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
