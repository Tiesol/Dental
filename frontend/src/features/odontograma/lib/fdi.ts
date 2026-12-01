import type { Hallazgo, Superficie, TipoDeHallazgo } from '@/api/types';

export const PIEZAS_SUPERIORES: number[] = [];
export const PIEZAS_INFERIORES: number[] = [];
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

export function etiquetaHallazgo(_tipo: TipoDeHallazgo): string {
  throw new Error('sin implementar');
}

export function etiquetaSuperficie(_superficie: Superficie): string {
  throw new Error('sin implementar');
}

export function superficiesPermitidas(_tipo: TipoDeHallazgo): Superficie[] {
  throw new Error('sin implementar');
}

export function describirHallazgo(_hallazgo: Hallazgo): string {
  throw new Error('sin implementar');
}

export function describirPieza(_pieza: number, _hallazgos: Hallazgo[]): string {
  throw new Error('sin implementar');
}
