import {
  OdontogramNotInProgressError,
  InvalidOdontogramError,
} from '../../../common/errors/domain-error';
import { AppointmentView } from '../../appointments/domain/appointment';
import { SURFACE_FINDINGS, Finding, RequestedFinding, SURFACES, FINDING_TYPES } from './odontogram';

// Notación FDI de la dentición permanente: cuadrante 1-4 y pieza 1-8 (11-18 ... 41-48).
export function isValidTooth(pieza: number): boolean {
  if (!Number.isInteger(pieza)) return false;
  const cuadrante = Math.floor(pieza / 10);
  const numero = pieza % 10;
  return cuadrante >= 1 && cuadrante <= 4 && numero >= 1 && numero <= 8;
}

const describeFinding = ({ pieza, superficie, tipo }: Finding) =>
  `${tipo} de la pieza ${pieza}${superficie ? ` (${superficie})` : ''}`;

// Valida los hallazgos de un odontograma y los devuelve normalizados (superficie null en los de
// pieza completa) y ordenados por pieza, superficie y tipo. Junta todos los problemas en un solo
// error para que el odontólogo los corrija de una vez.
export function validateFindings(requested: RequestedFinding[]): Finding[] {
  const findings = requested.map(({ pieza, superficie, tipo }) => ({
    pieza,
    superficie: superficie ?? null,
    tipo,
  }));
  const problems: string[] = [];
  const seen = new Set<string>();

  for (const finding of findings) {
    const { pieza, superficie, tipo } = finding;
    if (!isValidTooth(pieza)) {
      problems.push(`La pieza ${pieza} no existe en la notación FDI (11-18, 21-28, 31-38, 41-48).`);
      continue;
    }
    const onSurface = SURFACE_FINDINGS.includes(tipo);
    if (onSurface && !superficie) {
      problems.push(`${tipo} en la pieza ${pieza} necesita una superficie.`);
    } else if (!onSurface && superficie) {
      problems.push(`${tipo} se marca en la pieza ${pieza} completa, sin superficie.`);
    } else if (tipo === 'SELLANTE' && superficie !== 'OCLUSAL') {
      problems.push(`El sellante va en la superficie OCLUSAL (pieza ${pieza}).`);
    }
    const key = `${pieza}|${superficie}|${tipo}`;
    if (seen.has(key)) {
      problems.push(`El hallazgo ${describeFinding(finding)} está repetido.`);
    }
    seen.add(key);
  }

  const absentTeeth = new Set(findings.filter((h) => h.tipo === 'AUSENTE').map((h) => h.pieza));
  for (const pieza of absentTeeth) {
    if (findings.some((h) => h.pieza === pieza && h.tipo !== 'AUSENTE')) {
      problems.push(`La pieza ${pieza} está AUSENTE: no puede tener otros hallazgos.`);
    }
  }

  if (problems.length > 0) {
    throw new InvalidOdontogramError(problems);
  }
  return findings.sort(
    (a, b) =>
      a.pieza - b.pieza ||
      orderOf(SURFACES, a.superficie) - orderOf(SURFACES, b.superficie) ||
      orderOf(FINDING_TYPES, a.tipo) - orderOf(FINDING_TYPES, b.tipo),
  );
}

// Los de pieza completa (superficie null) van primero.
function orderOf<T>(list: readonly T[], value: T | null): number {
  return value === null ? -1 : list.indexOf(value);
}

// Como la observación: se registra mientras el paciente está siendo atendido.
export function assertOdontogramEditable(appointment: Pick<AppointmentView, 'estado'>): void {
  if (appointment.estado !== 'EN_ATENCION') {
    throw new OdontogramNotInProgressError();
  }
}
