import { describe, expect, it } from 'vitest';
import type { FindingType } from '@/api/types';
import { LOWER_TEETH, UPPER_TEETH, describeFinding, describeTooth, allowedSurfaces } from './fdi';

describe('arcadas en notación FDI', () => {
  it('ordena las piezas como se leen en el odontograma, de derecha a izquierda del paciente', () => {
    expect(UPPER_TEETH).toEqual([18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28]);
    expect(LOWER_TEETH).toEqual([48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38]);
  });
});

describe('superficiesPermitidas', () => {
  it.each<FindingType>(['CARIES', 'OBTURACION'])('%s admite las cinco superficies', (tipo) => {
    expect(allowedSurfaces(tipo)).toEqual(['VESTIBULAR', 'LINGUAL', 'MESIAL', 'DISTAL', 'OCLUSAL']);
  });

  it('el sellante solo va en la superficie oclusal', () => {
    expect(allowedSurfaces('SELLANTE')).toEqual(['OCLUSAL']);
  });

  it.each<FindingType>([
    'FRACTURA',
    'CORONA',
    'ENDODONCIA',
    'IMPLANTE',
    'AUSENTE',
    'EXTRACCION_INDICADA',
  ])('%s se marca en la pieza completa', (tipo) => {
    expect(allowedSurfaces(tipo)).toEqual([]);
  });
});

describe('describirHallazgo y describirPieza', () => {
  it('nombra el hallazgo con su superficie', () => {
    expect(describeFinding({ pieza: 16, superficie: 'OCLUSAL', tipo: 'OBTURACION' })).toBe(
      'Obturación oclusal',
    );
    expect(describeFinding({ pieza: 48, superficie: null, tipo: 'EXTRACCION_INDICADA' })).toBe(
      'Extracción indicada',
    );
  });

  it('describe una pieza con sus hallazgos, ignorando los de otras piezas', () => {
    const hallazgos = [
      { pieza: 26, superficie: 'MESIAL' as const, tipo: 'CARIES' as const },
      { pieza: 26, superficie: null, tipo: 'ENDODONCIA' as const },
      { pieza: 16, superficie: 'OCLUSAL' as const, tipo: 'OBTURACION' as const },
    ];

    expect(describeTooth(26, hallazgos)).toBe('Pieza 26: Endodoncia, Caries mesial');
  });

  it('una pieza sin hallazgos se describe como sana', () => {
    expect(describeTooth(11, [])).toBe('Pieza 11: sana');
  });
});
