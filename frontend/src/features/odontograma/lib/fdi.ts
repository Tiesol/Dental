import type { Finding, FindingType, Surface } from '@/api/types';

// Notación FDI, en el orden en que se dibuja el odontograma: la derecha del paciente a la
// izquierda de la pantalla.
export const UPPER_TEETH = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
export const LOWER_TEETH = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];

export const SURFACES: Surface[] = ['VESTIBULAR', 'LINGUAL', 'MESIAL', 'DISTAL', 'OCLUSAL'];
export const FINDING_TYPES: FindingType[] = [
  'CARIES',
  'OBTURACION',
  'SELLANTE',
  'FRACTURA',
  'CORONA',
  'ENDODONCIA',
  'IMPLANTE',
  'AUSENTE',
  'EXTRACCION_INDICADA',
];

const FINDING_LABELS: Record<FindingType, string> = {
  CARIES: 'Caries',
  OBTURACION: 'Obturación',
  SELLANTE: 'Sellante',
  FRACTURA: 'Fractura',
  CORONA: 'Corona',
  ENDODONCIA: 'Endodoncia',
  IMPLANTE: 'Implante',
  AUSENTE: 'Ausente',
  EXTRACCION_INDICADA: 'Extracción indicada',
};

const SURFACE_LABELS: Record<Surface, string> = {
  VESTIBULAR: 'Vestibular',
  LINGUAL: 'Lingual',
  MESIAL: 'Mesial',
  DISTAL: 'Distal',
  OCLUSAL: 'Oclusal',
};

export const findingLabel = (type: FindingType) => FINDING_LABELS[type];
export const surfaceLabel = (surface: Surface) => SURFACE_LABELS[surface];

// Refleja las reglas del backend (odontogram-rules.ts), que es quien decide.
export function allowedSurfaces(type: FindingType): Surface[] {
  if (type === 'SELLANTE') return ['OCLUSAL'];
  if (type === 'CARIES' || type === 'OBTURACION') return SURFACES;
  return [];
}

export function describeFinding({ superficie, tipo }: Finding): string {
  const name = findingLabel(tipo);
  return superficie ? `${name} ${surfaceLabel(superficie).toLowerCase()}` : name;
}

// Mismo orden que el backend: pieza, superficie (las de pieza completa primero) y tipo.
const orderOf = <T>(list: readonly T[], value: T | null) =>
  value === null ? -1 : list.indexOf(value);

export function sortFindings(findings: Finding[]): Finding[] {
  return [...findings].sort(
    (a, b) =>
      a.pieza - b.pieza ||
      orderOf(SURFACES, a.superficie) - orderOf(SURFACES, b.superficie) ||
      orderOf(FINDING_TYPES, a.tipo) - orderOf(FINDING_TYPES, b.tipo),
  );
}

export function describeTooth(tooth: number, findings: Finding[]): string {
  const own = sortFindings(findings.filter((f) => f.pieza === tooth));
  const detail = own.length > 0 ? own.map(describeFinding).join(', ') : 'sana';
  return `Pieza ${tooth}: ${detail}`;
}

export const sameFinding = (a: Finding, b: Finding) =>
  a.pieza === b.pieza && a.superficie === b.superficie && a.tipo === b.tipo;
