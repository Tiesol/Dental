import { CurrentUserData } from '../../../common/types/current-user';
import { AppointmentView } from '../../appointments/domain/appointment';
import { puedeVerCita } from '../../appointments/domain/appointment-rules';

// Quién está detrás de una conexión de tiempo real: lo mismo que request.user en HTTP.
export type SesionTiempoReal = Pick<CurrentUserData, 'userId' | 'role' | 'patientId' | 'dentistId'>;

// Qué le pasó a la cita. El cliente lo usa para redactar el aviso.
export type CambioDeCita = 'RESERVA' | 'REPROGRAMACION' | 'ESTADO' | 'OBSERVACION';

export const EVENTO_CITA = 'cita.actualizada';

export type EventoCita = {
  event: typeof EVENTO_CITA;
  data: { cambio: CambioDeCita; propia: boolean; cita: AppointmentView };
};

// El aviso llega solo a quien puede ver la cita por la API (paciente dueño, odontólogo asignado y
// ADMIN): para el resto, null. `propia` indica que el cambio lo hizo esta misma persona, para que
// la interfaz no le avise de lo que acaba de hacer.
export function eventoParaSesion(
  sesion: SesionTiempoReal,
  cita: AppointmentView,
  cambio: CambioDeCita,
  actorUserId: string,
): EventoCita | null {
  if (!puedeVerCita(cita, sesion)) {
    return null;
  }
  return { event: EVENTO_CITA, data: { cambio, propia: sesion.userId === actorUserId, cita } };
}
