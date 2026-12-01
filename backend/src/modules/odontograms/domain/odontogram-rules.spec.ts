import {
  OdontogramNotInProgressError,
  InvalidOdontogramError,
} from '../../../common/errors/domain-error';
import { AppointmentStatus } from '../../appointments/domain/appointment';
import { RequestedFinding } from './odontogram';
import { assertOdontogramEditable, isValidTooth, validateFindings } from './odontogram-rules';

// Devuelve los problemas que informa validateFindings (o [] si la lista es válida).
function problemsOf(findings: RequestedFinding[]): string[] {
  try {
    validateFindings(findings);
    return [];
  } catch (err) {
    expect(err).toBeInstanceOf(InvalidOdontogramError);
    return ((err as InvalidOdontogramError).details as { problemas: string[] }).problemas;
  }
}

describe('isValidTooth (notación FDI, dentición permanente)', () => {
  it.each([11, 18, 21, 28, 31, 38, 41, 48, 16, 36])('acepta la pieza %i', (pieza) => {
    expect(isValidTooth(pieza)).toBe(true);
  });

  it.each([0, 9, 10, 19, 20, 29, 39, 40, 49, 51, 85, 11.5])('rechaza la pieza %s', (pieza) => {
    expect(isValidTooth(pieza)).toBe(false);
  });
});

describe('validateFindings', () => {
  it('una boca sana (sin hallazgos) es válida', () => {
    expect(validateFindings([])).toEqual([]);
  });

  it('devuelve los hallazgos ordenados por pieza y con superficie null en los de pieza completa', () => {
    const result = validateFindings([
      { pieza: 36, superficie: 'OCLUSAL', tipo: 'CARIES' },
      { pieza: 11, tipo: 'CORONA' },
      { pieza: 16, superficie: 'MESIAL', tipo: 'OBTURACION' },
    ]);

    expect(result).toEqual([
      { pieza: 11, superficie: null, tipo: 'CORONA' },
      { pieza: 16, superficie: 'MESIAL', tipo: 'OBTURACION' },
      { pieza: 36, superficie: 'OCLUSAL', tipo: 'CARIES' },
    ]);
  });

  it('rechaza una pieza que no existe', () => {
    expect(problemsOf([{ pieza: 19, tipo: 'AUSENTE' }])).toEqual([
      'La pieza 19 no existe en la notación FDI (11-18, 21-28, 31-38, 41-48).',
    ]);
  });

  it.each(['CARIES', 'OBTURACION', 'SELLANTE'] as const)('%s necesita una superficie', (tipo) => {
    expect(problemsOf([{ pieza: 16, tipo }])).toEqual([
      `${tipo} en la pieza 16 necesita una superficie.`,
    ]);
  });

  it.each([
    'FRACTURA',
    'CORONA',
    'ENDODONCIA',
    'IMPLANTE',
    'AUSENTE',
    'EXTRACCION_INDICADA',
  ] as const)('%s se marca en la pieza completa, sin superficie', (tipo) => {
    expect(problemsOf([{ pieza: 16, superficie: 'MESIAL', tipo }])).toEqual([
      `${tipo} se marca en la pieza 16 completa, sin superficie.`,
    ]);
  });

  it('el sellante solo va en la superficie oclusal', () => {
    expect(problemsOf([{ pieza: 46, superficie: 'VESTIBULAR', tipo: 'SELLANTE' }])).toEqual([
      'El sellante va en la superficie OCLUSAL (pieza 46).',
    ]);
    expect(problemsOf([{ pieza: 46, superficie: 'OCLUSAL', tipo: 'SELLANTE' }])).toEqual([]);
  });

  it('rechaza un hallazgo repetido', () => {
    const cavity: RequestedFinding = { pieza: 26, superficie: 'DISTAL', tipo: 'CARIES' };

    expect(problemsOf([cavity, { ...cavity }])).toEqual([
      'El hallazgo CARIES de la pieza 26 (DISTAL) está repetido.',
    ]);
  });

  it('la misma pieza puede tener hallazgos distintos en superficies distintas', () => {
    expect(
      problemsOf([
        { pieza: 26, superficie: 'DISTAL', tipo: 'CARIES' },
        { pieza: 26, superficie: 'MESIAL', tipo: 'CARIES' },
        { pieza: 26, superficie: 'OCLUSAL', tipo: 'OBTURACION' },
        { pieza: 26, tipo: 'ENDODONCIA' },
      ]),
    ).toEqual([]);
  });

  it('una pieza AUSENTE no puede tener otros hallazgos', () => {
    expect(
      problemsOf([
        { pieza: 38, tipo: 'AUSENTE' },
        { pieza: 38, superficie: 'OCLUSAL', tipo: 'CARIES' },
      ]),
    ).toEqual(['La pieza 38 está AUSENTE: no puede tener otros hallazgos.']);
  });

  it('informa todos los problemas juntos', () => {
    expect(
      problemsOf([
        { pieza: 99, tipo: 'CORONA' },
        { pieza: 16, tipo: 'CARIES' },
      ]),
    ).toHaveLength(2);
  });
});

describe('assertOdontogramEditable', () => {
  it('se edita durante la atención', () => {
    expect(() => assertOdontogramEditable({ estado: 'EN_ATENCION' })).not.toThrow();
  });

  it.each<AppointmentStatus>(['PENDIENTE', 'CONFIRMADA', 'FINALIZADA', 'CANCELADA'])(
    'no se edita en una cita %s',
    (estado) => {
      expect(() => assertOdontogramEditable({ estado })).toThrow(OdontogramNotInProgressError);
    },
  );
});
