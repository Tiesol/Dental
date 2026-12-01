import { API_URL } from './http';
import type { AppointmentResponse } from './types';

// Qué le pasó a la cita (lo decide el backend).
export type AppointmentChange = 'RESERVA' | 'REPROGRAMACION' | 'ESTADO' | 'OBSERVACION';

// Aviso "cita.actualizada". propia: el cambio lo hizo el mismo usuario (en esta u otra pestaña).
// Las claves vienen así del backend.
export type AppointmentEvent = {
  cambio: AppointmentChange;
  propia: boolean;
  cita: AppointmentResponse;
};

// El WebSocket vive en la misma API: http → ws, https → wss, y la ruta /ws.
export function realtimeUrl(apiUrl: string): string {
  const url = new URL(apiUrl, window.location.href);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.pathname = `${url.pathname.replace(/\/$/, '')}/ws`;
  return url.toString();
}

export const REALTIME_URL = realtimeUrl(API_URL);

// El backend cierra con 4001 si el token falta, es inválido o venció: reconectar no sirve.
const CLOSE_UNAUTHENTICATED = 4001;
const RETRY_DELAYS_MS = [1_000, 2_000, 5_000, 10_000, 30_000];

export type RealtimeOptions = {
  token: string;
  onEvent: (event: AppointmentEvent) => void;
  // Se llama al volver a autenticarse tras un corte: pudo perderse algún aviso.
  onReconnect?: () => void;
  url?: string;
  // Espera antes de cada reintento; el último valor se repite.
  retryDelaysMs?: number[];
};

function appointmentEvent(raw: unknown): AppointmentEvent | null {
  try {
    const message = JSON.parse(String(raw)) as {
      event?: unknown;
      data?: Partial<AppointmentEvent>;
    };
    const data = message.data;
    if (message.event !== 'cita.actualizada' || typeof data?.cita?.id !== 'string') return null;
    return data as AppointmentEvent;
  } catch {
    return null;
  }
}

function isAuthenticated(raw: unknown): boolean {
  try {
    return (JSON.parse(String(raw)) as { event?: unknown }).event === 'autenticado';
  } catch {
    return false;
  }
}

// Abre la conexión de avisos. El token va en el primer mensaje, no en la URL, para que no quede
// en logs. Devuelve la función que la cierra para siempre (al cerrar sesión o desmontar).
export function connectRealtime({
  token,
  onEvent,
  onReconnect,
  url = REALTIME_URL,
  retryDelaysMs = RETRY_DELAYS_MS,
}: RealtimeOptions): () => void {
  let socket: WebSocket | null = null;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let attempts = 0;
  let authenticatedBefore = false;
  let closed = false;

  const open = () => {
    const current = new WebSocket(url);
    socket = current;
    current.addEventListener('open', () => {
      current.send(JSON.stringify({ event: 'autenticar', data: { token } }));
    });
    current.addEventListener('message', (e: MessageEvent) => {
      if (isAuthenticated(e.data)) {
        attempts = 0;
        if (authenticatedBefore) onReconnect?.();
        authenticatedBefore = true;
        return;
      }
      const event = appointmentEvent(e.data);
      if (event) onEvent(event);
    });
    current.addEventListener('close', (e: CloseEvent) => {
      if (socket === current) socket = null;
      if (closed || e.code === CLOSE_UNAUTHENTICATED) return;
      const delay = retryDelaysMs[Math.min(attempts, retryDelaysMs.length - 1)];
      attempts += 1;
      retry = setTimeout(open, delay);
    });
  };

  open();
  return () => {
    closed = true;
    clearTimeout(retry);
    socket?.close(1000, 'Fin de la sesión');
  };
}
