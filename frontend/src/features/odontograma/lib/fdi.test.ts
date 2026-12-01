import { describe, expect, it } from 'vitest';
import type { TipoDeHallazgo } from '@/api/types';
import {
  PIEZAS_INFERIORES,
  PIEZAS_SUPERIORES,
  describirHallazgo,
  describirPieza,
  superficiesPermitidas,
} from './fdi';

describe('arcadas en notación FDI', () => {
  it('ordena las piezas como se leen en el odontograma, de derecha a izquierda del paciente', () => {
    expect(PIEZAS_SUPERIORES).toEqual([
      18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28,
    ]);
    expect(PIEZAS_INFERIORES).toEqual([
      48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38,
    ]);
  });
});

describe('superficiesPermitidas', () => {
  it.each<TipoDeHallazgo>(['CARIES', 'OBTURACION'])('%s admite las cinco superficies', (tipo) => {
    expect(superficiesPermitidas(tipo)).toEqual([
      'VESTIBULAR',
      'LINGUAL',
      'MESIAL',
      'DISTAL',
      'OCLUSAL',
    ]);
  });

  it('el sellante solo va en la superficie oclusal', () => {
    expect(superficiesPermitidas('SELLANTE')).toEqual(['OCLUSAL']);
  });

  it.each<TipoDeHallazgo>([
    'FRACTURA',
    'CORONA',
    'ENDODONCIA',
    'IMPLANTE',
    'AUSENTE',
    'EXTRACCION_INDICADA',
  ])('%s se marca en la pieza completa', (tipo) => {
    expect(superficiesPermitidas(tipo)).toEqual([]);
  });
});

describe('describirHallazgo y describirPieza', () => {
  it('nombra el hallazgo con su superficie', () => {
    expect(describirHallazgo({ pieza: 16, superficie: 'OCLUSAL', tipo: 'OBTURACION' })).toBe(
      'Obturación oclusal',
    );
    expect(describirHallazgo({ pieza: 48, superficie: null, tipo: 'EXTRACCION_INDICADA' })).toBe(
      'Extracción indicada',
    );
  });

  it('describe una pieza con sus hallazgos, ignorando los de otras piezas', () => {
    const hallazgos = [
      { pieza: 26, superficie: 'MESIAL' as const, tipo: 'CARIES' as const },
      { pieza: 26, superficie: null, tipo: 'ENDODONCIA' as const },
      { pieza: 16, superficie: 'OCLUSAL' as const, tipo: 'OBTURACION' as const },
    ];

    expect(describirPieza(26, hallazgos)).toBe('Pieza 26: Endodoncia, Caries mesial');
  });

  it('una pieza sin hallazgos se describe como sana', () => {
    expect(describirPieza(11, [])).toBe('Pieza 11: sana');
  });
});
