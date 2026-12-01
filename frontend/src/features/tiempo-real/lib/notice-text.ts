import type { AppointmentEvent } from '@/api/realtime';
import type { Role } from '@/api/types';
import { statusLabel } from '@/shared/lib/appointment-status';
import { formatDateTime } from '@/shared/lib/dates';

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// Texto del aviso de un cambio ajeno. Al paciente se le habla de "tu cita"; al odontólogo y al
// ADMIN se les dice de qué paciente es.
export function noticeText({ cambio, cita }: AppointmentEvent, role: Role): string {
  const date = formatDateTime(cita.horaInicio);
  const service = cita.servicio.nombre;
  const patient = `${cita.paciente.nombre} ${cita.paciente.apellido}`;
  const whose =
    role === 'PACIENTE' ? `tu cita de ${service}` : `la cita de ${patient} (${service})`;

  switch (cambio) {
    case 'RESERVA':
      return role === 'PACIENTE'
        ? `Tu cita de ${service} quedó reservada para el ${date}.`
        : `Nueva cita: ${patient} reservó ${service} para el ${date}.`;
    case 'REPROGRAMACION':
      return `${capitalize(whose)} se movió al ${date}.`;
    case 'OBSERVACION':
      return `Se registró la observación de ${whose} del ${date}.`;
    case 'ESTADO':
      return `${capitalize(whose)} del ${date} ahora está ${statusLabel(cita.estado)}.`;
  }
}
