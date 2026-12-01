import type { EventoCita } from '@/api/tiempo-real';
import type { Role } from '@/api/types';
import { formatearFechaHora } from '@/shared/lib/dates';
import { etiquetaEstado } from '@/shared/lib/estados-cita';

const conMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

// Texto del aviso de un cambio ajeno. Al paciente se le habla de "tu cita"; al odontólogo y al
// ADMIN se les dice de qué paciente es.
export function textoDelAviso({ cambio, cita }: EventoCita, rol: Role): string {
  const fecha = formatearFechaHora(cita.horaInicio);
  const servicio = cita.servicio.nombre;
  const paciente = `${cita.paciente.nombre} ${cita.paciente.apellido}`;
  const deQuien =
    rol === 'PACIENTE' ? `tu cita de ${servicio}` : `la cita de ${paciente} (${servicio})`;

  switch (cambio) {
    case 'RESERVA':
      return rol === 'PACIENTE'
        ? `Tu cita de ${servicio} quedó reservada para el ${fecha}.`
        : `Nueva cita: ${paciente} reservó ${servicio} para el ${fecha}.`;
    case 'REPROGRAMACION':
      return `${conMayuscula(deQuien)} se movió al ${fecha}.`;
    case 'OBSERVACION':
      return `Se registró la observación de ${deQuien} del ${fecha}.`;
    case 'ESTADO':
      return `${conMayuscula(deQuien)} del ${fecha} ahora está ${etiquetaEstado(cita.estado)}.`;
  }
}
