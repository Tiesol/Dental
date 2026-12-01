import {
  OdontogramaFueraDeAtencionError,
  OdontogramaInvalidoError,
} from '../../../common/errors/domain-error';
import { AppointmentView } from '../../appointments/domain/appointment';
import {
  HALLAZGOS_DE_SUPERFICIE,
  Hallazgo,
  HallazgoPedido,
  SUPERFICIES,
  TIPOS_DE_HALLAZGO,
} from './odontogram';

// Notación FDI de la dentición permanente: cuadrante 1-4 y pieza 1-8 (11-18 ... 41-48).
export function esPiezaValida(pieza: number): boolean {
  if (!Number.isInteger(pieza)) return false;
  const cuadrante = Math.floor(pieza / 10);
  const numero = pieza % 10;
  return cuadrante >= 1 && cuadrante <= 4 && numero >= 1 && numero <= 8;
}

const describir = ({ pieza, superficie, tipo }: Hallazgo) =>
  `${tipo} de la pieza ${pieza}${superficie ? ` (${superficie})` : ''}`;

// Valida los hallazgos de un odontograma y los devuelve normalizados (superficie null en los de
// pieza completa) y ordenados por pieza, superficie y tipo. Junta todos los problemas en un solo
// error para que el odontólogo los corrija de una vez.
export function validarHallazgos(pedidos: HallazgoPedido[]): Hallazgo[] {
  const hallazgos = pedidos.map(({ pieza, superficie, tipo }) => ({
    pieza,
    superficie: superficie ?? null,
    tipo,
  }));
  const problemas: string[] = [];
  const vistos = new Set<string>();

  for (const hallazgo of hallazgos) {
    const { pieza, superficie, tipo } = hallazgo;
    if (!esPiezaValida(pieza)) {
      problemas.push(
        `La pieza ${pieza} no existe en la notación FDI (11-18, 21-28, 31-38, 41-48).`,
      );
      continue;
    }
    const deSuperficie = HALLAZGOS_DE_SUPERFICIE.includes(tipo);
    if (deSuperficie && !superficie) {
      problemas.push(`${tipo} en la pieza ${pieza} necesita una superficie.`);
    } else if (!deSuperficie && superficie) {
      problemas.push(`${tipo} se marca en la pieza ${pieza} completa, sin superficie.`);
    } else if (tipo === 'SELLANTE' && superficie !== 'OCLUSAL') {
      problemas.push(`El sellante va en la superficie OCLUSAL (pieza ${pieza}).`);
    }
    const clave = `${pieza}|${superficie}|${tipo}`;
    if (vistos.has(clave)) {
      problemas.push(`El hallazgo ${describir(hallazgo)} está repetido.`);
    }
    vistos.add(clave);
  }

  const ausentes = new Set(hallazgos.filter((h) => h.tipo === 'AUSENTE').map((h) => h.pieza));
  for (const pieza of ausentes) {
    if (hallazgos.some((h) => h.pieza === pieza && h.tipo !== 'AUSENTE')) {
      problemas.push(`La pieza ${pieza} está AUSENTE: no puede tener otros hallazgos.`);
    }
  }

  if (problemas.length > 0) {
    throw new OdontogramaInvalidoError(problemas);
  }
  return hallazgos.sort(
    (a, b) =>
      a.pieza - b.pieza ||
      ordenDe(SUPERFICIES, a.superficie) - ordenDe(SUPERFICIES, b.superficie) ||
      ordenDe(TIPOS_DE_HALLAZGO, a.tipo) - ordenDe(TIPOS_DE_HALLAZGO, b.tipo),
  );
}

// Los de pieza completa (superficie null) van primero.
function ordenDe<T>(lista: readonly T[], valor: T | null): number {
  return valor === null ? -1 : lista.indexOf(valor);
}

// Como la observación: se registra mientras el paciente está siendo atendido.
export function assertOdontogramaEditable(cita: Pick<AppointmentView, 'estado'>): void {
  if (cita.estado !== 'EN_ATENCION') {
    throw new OdontogramaFueraDeAtencionError();
  }
}
