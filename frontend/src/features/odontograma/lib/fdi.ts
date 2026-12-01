import type { Hallazgo, Superficie, TipoDeHallazgo } from '@/api/types';

// Notación FDI, en el orden en que se dibuja el odontograma: la derecha del paciente a la
// izquierda de la pantalla.
export const PIEZAS_SUPERIORES = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
export const PIEZAS_INFERIORES = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];

export const SUPERFICIES: Superficie[] = ['VESTIBULAR', 'LINGUAL', 'MESIAL', 'DISTAL', 'OCLUSAL'];
export const TIPOS_DE_HALLAZGO: TipoDeHallazgo[] = [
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

const ETIQUETAS_HALLAZGO: Record<TipoDeHallazgo, string> = {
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

const ETIQUETAS_SUPERFICIE: Record<Superficie, string> = {
  VESTIBULAR: 'Vestibular',
  LINGUAL: 'Lingual',
  MESIAL: 'Mesial',
  DISTAL: 'Distal',
  OCLUSAL: 'Oclusal',
};

export const etiquetaHallazgo = (tipo: TipoDeHallazgo) => ETIQUETAS_HALLAZGO[tipo];
export const etiquetaSuperficie = (superficie: Superficie) => ETIQUETAS_SUPERFICIE[superficie];

// Refleja las reglas del backend (odontogram-rules.ts), que es quien decide.
export function superficiesPermitidas(tipo: TipoDeHallazgo): Superficie[] {
  if (tipo === 'SELLANTE') return ['OCLUSAL'];
  if (tipo === 'CARIES' || tipo === 'OBTURACION') return SUPERFICIES;
  return [];
}

export function describirHallazgo({ superficie, tipo }: Hallazgo): string {
  const nombre = etiquetaHallazgo(tipo);
  return superficie ? `${nombre} ${etiquetaSuperficie(superficie).toLowerCase()}` : nombre;
}

// Mismo orden que el backend: pieza, superficie (las de pieza completa primero) y tipo.
const orden = <T>(lista: readonly T[], valor: T | null) =>
  valor === null ? -1 : lista.indexOf(valor);

export function ordenarHallazgos(hallazgos: Hallazgo[]): Hallazgo[] {
  return [...hallazgos].sort(
    (a, b) =>
      a.pieza - b.pieza ||
      orden(SUPERFICIES, a.superficie) - orden(SUPERFICIES, b.superficie) ||
      orden(TIPOS_DE_HALLAZGO, a.tipo) - orden(TIPOS_DE_HALLAZGO, b.tipo),
  );
}

export function describirPieza(pieza: number, hallazgos: Hallazgo[]): string {
  const propios = ordenarHallazgos(hallazgos.filter((h) => h.pieza === pieza));
  const detalle = propios.length > 0 ? propios.map(describirHallazgo).join(', ') : 'sana';
  return `Pieza ${pieza}: ${detalle}`;
}

export const mismoHallazgo = (a: Hallazgo, b: Hallazgo) =>
  a.pieza === b.pieza && a.superficie === b.superficie && a.tipo === b.tipo;
