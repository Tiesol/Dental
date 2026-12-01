import { CurrentUserData } from '../../../common/types/current-user';
import { AppointmentView } from '../../appointments/domain/appointment';
import { canViewAppointment } from '../../appointments/domain/appointment-rules';

// Quién está detrás de una conexión de tiempo real: lo mismo que request.user en HTTP.
export type RealtimeSession = Pick<CurrentUserData, 'userId' | 'role' | 'patientId' | 'dentistId'>;

// Qué le pasó a la cita. El cliente lo usa para redactar el aviso.
export type AppointmentChange = 'RESERVA' | 'REPROGRAMACION' | 'ESTADO' | 'OBSERVACION';

export const APPOINTMENT_EVENT = 'cita.actualizada';

// Contrato con el frontend: las claves del mensaje van en español, como el resto de la API.
export type AppointmentEvent = {
  event: typeof APPOINTMENT_EVENT;
  data: { cambio: AppointmentChange; propia: boolean; cita: AppointmentView };
};

// El aviso llega solo a quien puede ver la cita por la API (paciente dueño, odontólogo asignado y
// ADMIN): para el resto, null. `propia` indica que el cambio lo hizo esta misma persona, para que
// la interfaz no le avise de lo que acaba de hacer.
export function eventForSession(
  session: RealtimeSession,
  appointment: AppointmentView,
  change: AppointmentChange,
  actorUserId: string,
): AppointmentEvent | null {
  if (!canViewAppointment(appointment, session)) {
    return null;
  }
  return {
    event: APPOINTMENT_EVENT,
    data: { cambio: change, propia: session.userId === actorUserId, cita: appointment },
  };
}
