import { API_URL } from './http';
import type { AppointmentResponse } from './types';

// Qué le pasó a la cita (lo decide el backend).
export type CambioDeCita = 'RESERVA' | 'REPROGRAMACION' | 'ESTADO' | 'OBSERVACION';

// Aviso "cita.actualizada". propia: el cambio lo hizo el mismo usuario (en esta u otra pestaña).
export type EventoCita = { cambio: CambioDeCita; propia: boolean; cita: AppointmentResponse };

export function urlDeTiempoReal(_apiUrl: string): string {
  throw new Error('sin implementar');
}

export const URL_TIEMPO_REAL = 'ws://localhost:3000/api/v1/ws';
void API_URL;

export type OpcionesTiempoReal = {
  token: string;
  alEvento: (evento: EventoCita) => void;
  alReconectar?: () => void;
  url?: string;
  esperasMs?: number[];
};

export function conectarTiempoReal(_opciones: OpcionesTiempoReal): () => void {
  throw new Error('sin implementar');
}
