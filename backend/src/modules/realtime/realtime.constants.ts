import { API_PREFIX } from '../../app.setup';

// Ruta del WebSocket. El prefijo global de Nest no se aplica a los gateways: se arma aquí.
export const REALTIME_PATH = `/${API_PREFIX}/ws`;

// Milisegundos que una conexión puede seguir abierta sin enviar el mensaje "autenticar".
export const AUTH_TIMEOUT = Symbol('AUTH_TIMEOUT');
export const AUTH_TIMEOUT_MS = 10_000;

// Código de cierre propio (rango 4000-4999): token ausente, inválido o vencido. El cliente no
// debe reconectar con el mismo token.
export const CLOSE_UNAUTHENTICATED = 4001;
