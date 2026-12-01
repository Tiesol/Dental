import {
  OdontogramaFueraDeAtencionError,
  OdontogramaInvalidoError,
} from '../../../common/errors/domain-error';
import { AppointmentStatus } from '../../appointments/domain/appointment';
import { HallazgoPedido } from './odontogram';
import { assertOdontogramaEditable, esPiezaValida, validarHallazgos } from './odontogram-rules';

// Devuelve los problemas que informa validarHallazgos (o [] si la lista es válida).
function problemasDe(hallazgos: HallazgoPedido[]): string[] {
  try {
    validarHallazgos(hallazgos);
    return [];
  } catch (err) {
    expect(err).toBeInstanceOf(OdontogramaInvalidoError);
    return ((err as OdontogramaInvalidoError).details as { problemas: string[] }).problemas;
  }
}

describe('esPiezaValida (notación FDI, dentición permanente)', () => {
  it.each([11, 18, 21, 28, 31, 38, 41, 48, 16, 36])('acepta la pieza %i', (pieza) => {
    expect(esPiezaValida(pieza)).toBe(true);
  });

  it.each([0, 9, 10, 19, 20, 29, 39, 40, 49, 51, 85, 11.5])('rechaza la pieza %s', (pieza) => {
    expect(esPiezaValida(pieza)).toBe(false);
  });
});

describe('validarHallazgos', () => {
  it('una boca sana (sin hallazgos) es válida', () => {
    expect(validarHallazgos([])).toEqual([]);
  });

  it('devuelve los hallazgos ordenados por pieza y con superficie null en los de pieza completa', () => {
    const resultado = validarHallazgos([
      { pieza: 36, superficie: 'OCLUSAL', tipo: 'CARIES' },
      { pieza: 11, tipo: 'CORONA' },
      { pieza: 16, superficie: 'MESIAL', tipo: 'OBTURACION' },
    ]);

    expect(resultado).toEqual([
      { pieza: 11, superficie: null, tipo: 'CORONA' },
      { pieza: 16, superficie: 'MESIAL', tipo: 'OBTURACION' },
      { pieza: 36, superficie: 'OCLUSAL', tipo: 'CARIES' },
    ]);
  });

  it('rechaza una pieza que no existe', () => {
    expect(problemasDe([{ pieza: 19, tipo: 'AUSENTE' }])).toEqual([
      'La pieza 19 no existe en la notación FDI (11-18, 21-28, 31-38, 41-48).',
    ]);
  });

  it.each(['CARIES', 'OBTURACION', 'SELLANTE'] as const)('%s necesita una superficie', (tipo) => {
    expect(problemasDe([{ pieza: 16, tipo }])).toEqual([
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
    expect(problemasDe([{ pieza: 16, superficie: 'MESIAL', tipo }])).toEqual([
      `${tipo} se marca en la pieza 16 completa, sin superficie.`,
    ]);
  });

  it('el sellante solo va en la superficie oclusal', () => {
    expect(problemasDe([{ pieza: 46, superficie: 'VESTIBULAR', tipo: 'SELLANTE' }])).toEqual([
      'El sellante va en la superficie OCLUSAL (pieza 46).',
    ]);
    expect(problemasDe([{ pieza: 46, superficie: 'OCLUSAL', tipo: 'SELLANTE' }])).toEqual([]);
  });

  it('rechaza un hallazgo repetido', () => {
    const caries: HallazgoPedido = { pieza: 26, superficie: 'DISTAL', tipo: 'CARIES' };

    expect(problemasDe([caries, { ...caries }])).toEqual([
      'El hallazgo CARIES de la pieza 26 (DISTAL) está repetido.',
    ]);
  });

  it('la misma pieza puede tener hallazgos distintos en superficies distintas', () => {
    expect(
      problemasDe([
        { pieza: 26, superficie: 'DISTAL', tipo: 'CARIES' },
        { pieza: 26, superficie: 'MESIAL', tipo: 'CARIES' },
        { pieza: 26, superficie: 'OCLUSAL', tipo: 'OBTURACION' },
        { pieza: 26, tipo: 'ENDODONCIA' },
      ]),
    ).toEqual([]);
  });

  it('una pieza AUSENTE no puede tener otros hallazgos', () => {
    expect(
      problemasDe([
        { pieza: 38, tipo: 'AUSENTE' },
        { pieza: 38, superficie: 'OCLUSAL', tipo: 'CARIES' },
      ]),
    ).toEqual(['La pieza 38 está AUSENTE: no puede tener otros hallazgos.']);
  });

  it('informa todos los problemas juntos', () => {
    expect(
      problemasDe([
        { pieza: 99, tipo: 'CORONA' },
        { pieza: 16, tipo: 'CARIES' },
      ]),
    ).toHaveLength(2);
  });
});

describe('assertOdontogramaEditable', () => {
  it('se edita durante la atención', () => {
    expect(() => assertOdontogramaEditable({ estado: 'EN_ATENCION' })).not.toThrow();
  });

  it.each<AppointmentStatus>(['PENDIENTE', 'CONFIRMADA', 'FINALIZADA', 'CANCELADA'])(
    'no se edita en una cita %s',
    (estado) => {
      expect(() => assertOdontogramaEditable({ estado })).toThrow(OdontogramaFueraDeAtencionError);
    },
  );
});
