import { http } from '../http';
import type { Hallazgo, OdontogramaResponse } from '../types';

export const odontogramasApi = {
  // Historial del paciente hasta esa cita, del más reciente al más antiguo.
  historial: (citaId: string, signal?: AbortSignal) =>
    http.get<OdontogramaResponse[]>(`/appointments/${citaId}/odontograms`, signal),
  // Solo el odontólogo asignado, con la cita EN_ATENCION. Reemplaza todos los hallazgos.
  guardar: (citaId: string, hallazgos: Hallazgo[]) =>
    http.put<OdontogramaResponse>(`/appointments/${citaId}/odontogram`, { hallazgos }),
};
