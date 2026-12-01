import { http } from '../http';
import type { Finding, OdontogramResponse } from '../types';

export const odontogramsApi = {
  // Historial del paciente hasta esa cita, del más reciente al más antiguo.
  history: (appointmentId: string, signal?: AbortSignal) =>
    http.get<OdontogramResponse[]>(`/appointments/${appointmentId}/odontograms`, signal),
  // Solo el odontólogo asignado, con la cita EN_ATENCION. Reemplaza todos los hallazgos.
  save: (appointmentId: string, findings: Finding[]) =>
    http.put<OdontogramResponse>(`/appointments/${appointmentId}/odontogram`, {
      hallazgos: findings,
    }),
};
