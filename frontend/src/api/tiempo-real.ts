import { API_URL } from './http';
import type { AppointmentResponse } from './types';

// Qué le pasó a la cita (lo decide el backend).
export type CambioDeCita = 'RESERVA' | 'REPROGRAMACION' | 'ESTADO' | 'OBSERVACION';

// Aviso "cita.actualizada". propia: el cambio lo hizo el mismo usuario (en esta u otra pestaña).
export type EventoCita = { cambio: CambioDeCita; propia: boolean; cita: AppointmentResponse };

// El WebSocket vive en la misma API: http → ws, https → wss, y la ruta /ws.
export function urlDeTiempoReal(apiUrl: string): string {
  const url = new URL(apiUrl, window.location.href);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.pathname = `${url.pathname.replace(/\/$/, '')}/ws`;
  return url.toString();
}

export const URL_TIEMPO_REAL = urlDeTiempoReal(API_URL);

// El backend cierra con 4001 si el token falta, es inválido o venció: reconectar no sirve.
const CIERRE_NO_AUTENTICADO = 4001;
const ESPERAS_MS = [1_000, 2_000, 5_000, 10_000, 30_000];

export type OpcionesTiempoReal = {
  token: string;
  alEvento: (evento: EventoCita) => void;
  // Se llama al volver a autenticarse tras un corte: pudo perderse algún aviso.
  alReconectar?: () => void;
  url?: string;
  // Espera antes de cada reintento; el último valor se repite.
  esperasMs?: number[];
};

function eventoCita(texto: unknown): EventoCita | null {
  try {
    const mensaje = JSON.parse(String(texto)) as { event?: unknown; data?: Partial<EventoCita> };
    const data = mensaje.data;
    if (mensaje.event !== 'cita.actualizada' || typeof data?.cita?.id !== 'string') return null;
    return data as EventoCita;
  } catch {
    return null;
  }
}

function esAutenticado(texto: unknown): boolean {
  try {
    return (JSON.parse(String(texto)) as { event?: unknown }).event === 'autenticado';
  } catch {
    return false;
  }
}

// Abre la conexión de avisos. El token va en el primer mensaje, no en la URL, para que no quede
// en logs. Devuelve la función que la cierra para siempre (al cerrar sesión o desmontar).
export function conectarTiempoReal({
  token,
  alEvento,
  alReconectar,
  url = URL_TIEMPO_REAL,
  esperasMs = ESPERAS_MS,
}: OpcionesTiempoReal): () => void {
  let socket: WebSocket | null = null;
  let reintento: ReturnType<typeof setTimeout> | undefined;
  let intentos = 0;
  let yaSeAutentico = false;
  let cerrada = false;

  const abrir = () => {
    const actual = new WebSocket(url);
    socket = actual;
    actual.addEventListener('open', () => {
      actual.send(JSON.stringify({ event: 'autenticar', data: { token } }));
    });
    actual.addEventListener('message', (e: MessageEvent) => {
      if (esAutenticado(e.data)) {
        intentos = 0;
        if (yaSeAutentico) alReconectar?.();
        yaSeAutentico = true;
        return;
      }
      const evento = eventoCita(e.data);
      if (evento) alEvento(evento);
    });
    actual.addEventListener('close', (e: CloseEvent) => {
      if (socket === actual) socket = null;
      if (cerrada || e.code === CIERRE_NO_AUTENTICADO) return;
      const espera = esperasMs[Math.min(intentos, esperasMs.length - 1)];
      intentos += 1;
      reintento = setTimeout(abrir, espera);
    });
  };

  abrir();
  return () => {
    cerrada = true;
    clearTimeout(reintento);
    socket?.close(1000, 'Fin de la sesión');
  };
}
