// Tipos de dominio del odontograma. No dependen de Prisma: el repository mapea las filas.

export const SUPERFICIES = ['VESTIBULAR', 'LINGUAL', 'MESIAL', 'DISTAL', 'OCLUSAL'] as const;
export type Superficie = (typeof SUPERFICIES)[number];

export const TIPOS_DE_HALLAZGO = [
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
export type TipoDeHallazgo = (typeof TIPOS_DE_HALLAZGO)[number];

// Se marcan en una superficie; el resto de los tipos, en la pieza completa.
export const HALLAZGOS_DE_SUPERFICIE: readonly TipoDeHallazgo[] = [
  'CARIES',
  'OBTURACION',
  'SELLANTE',
];

// pieza: notación FDI de la dentición permanente (11-18, 21-28, 31-38, 41-48).
export type Hallazgo = { pieza: number; superficie: Superficie | null; tipo: TipoDeHallazgo };

// Lo que llega del cliente: superficie puede faltar.
export type HallazgoPedido = {
  pieza: number;
  superficie?: Superficie | null;
  tipo: TipoDeHallazgo;
};

// Odontograma de una cita, tal como lo devuelve la API.
export type OdontogramView = {
  id: string;
  appointmentId: string;
  // Inicio de la cita en que se registró.
  fecha: Date;
  odontologo: { id: string; nombre: string };
  hallazgos: Hallazgo[];
  actualizadoEn: Date;
};
