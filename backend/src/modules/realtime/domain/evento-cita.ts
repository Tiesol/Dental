import { CurrentUserData } from '../../../common/types/current-user';
import { AppointmentView } from '../../appointments/domain/appointment';

// Quién está detrás de una conexión de tiempo real: lo mismo que request.user en HTTP.
export type SesionTiempoReal = Pick<CurrentUserData, 'userId' | 'role' | 'patientId' | 'dentistId'>;

// Qué le pasó a la cita. El cliente lo usa para redactar el aviso.
export type CambioDeCita = 'RESERVA' | 'REPROGRAMACION' | 'ESTADO' | 'OBSERVACION';

export const EVENTO_CITA = 'cita.actualizada';

export type EventoCita = {
  event: typeof EVENTO_CITA;
  data: { cambio: CambioDeCita; propia: boolean; cita: AppointmentView };
};

export function eventoParaSesion(
  _sesion: SesionTiempoReal,
  _cita: AppointmentView,
  _cambio: CambioDeCita,
  _actorUserId: string,
): EventoCita | null {
  throw new Error('sin implementar');
}
