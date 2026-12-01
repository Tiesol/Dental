import { AppointmentView } from '../../appointments/domain/appointment';
import { Hallazgo, HallazgoPedido } from './odontogram';

export function esPiezaValida(_pieza: number): boolean {
  throw new Error('sin implementar');
}

export function validarHallazgos(_hallazgos: HallazgoPedido[]): Hallazgo[] {
  throw new Error('sin implementar');
}

export function assertOdontogramaEditable(_cita: Pick<AppointmentView, 'estado'>): void {
  throw new Error('sin implementar');
}
