// Tipos de dominio del odontograma. No dependen de Prisma: el repository mapea las filas.

export const SURFACES = ['VESTIBULAR', 'LINGUAL', 'MESIAL', 'DISTAL', 'OCLUSAL'] as const;
export type Surface = (typeof SURFACES)[number];

export const FINDING_TYPES = [
  'CARIES',
  'OBTURACION',
  'SELLANTE',
  'FRACTURA',
  'CORONA',
  'ENDODONCIA',
  'IMPLANTE',
  'AUSENTE',
  'EXTRACCION_INDICADA',
] as const;
export type FindingType = (typeof FINDING_TYPES)[number];

// Se marcan en una superficie; el resto de los tipos, en la pieza completa.
export const SURFACE_FINDINGS: readonly FindingType[] = ['CARIES', 'OBTURACION', 'SELLANTE'];

// pieza: notación FDI de la dentición permanente (11-18, 21-28, 31-38, 41-48).
export type Finding = { pieza: number; superficie: Surface | null; tipo: FindingType };

// Lo que llega del cliente: superficie puede faltar.
export type RequestedFinding = {
  pieza: number;
  superficie?: Surface | null;
  tipo: FindingType;
};

// Odontograma de una cita, tal como lo devuelve la API.
export type OdontogramView = {
  id: string;
  appointmentId: string;
  // Inicio de la cita en que se registró.
  fecha: Date;
  odontologo: { id: string; nombre: string };
  hallazgos: Finding[];
  actualizadoEn: Date;
};
