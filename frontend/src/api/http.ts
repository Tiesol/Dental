import { ApiError, MENSAJE_SIN_CONEXION } from './errors';
import { tokenStore } from './token';

export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/v1';

// `signal` cancela la petición (filtro nuevo, pantalla que se desmonta). Una cancelación se propaga
// como AbortError, no como ApiError: no es un fallo y nadie la muestra.
type Options = { body?: unknown; signal?: AbortSignal };

// Avisos de "sesión expirada": si el backend rechaza con 401 un token que sí enviamos (venció,
// o un ADMIN deshabilitó la cuenta), se borra el token y se avisa a quien escuche (AuthProvider),
// que cierra la sesión para que RequireRole lleve al login.
const alExpirarSesion = new Set<() => void>();

export function onSesionExpirada(listener: () => void): () => void {
  alExpirarSesion.add(listener);
  return () => alExpirarSesion.delete(listener);
}

// Único punto de acceso a la red. Adjunta el JWT y traduce todo fallo a ApiError.
async function request<T>(method: string, path: string, options: Options = {}): Promise<T> {
  const token = tokenStore.get();
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (err) {
    if (options.signal?.aborted) throw err;
    throw new ApiError(0, MENSAJE_SIN_CONEXION);
  }

  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token) {
      tokenStore.clear();
      alExpirarSesion.forEach((listener) => listener());
    }
    throw new ApiError(res.status, extraerMensaje(data), data);
  }
  return data as T;
}

// ValidationPipe devuelve `message` como arreglo; el filtro de dominio como string.
function extraerMensaje(data: unknown): string {
  if (data && typeof data === 'object' && 'message' in data) {
    const { message } = data as { message: unknown };
    if (Array.isArray(message)) return message.join('. ');
    if (typeof message === 'string') return message;
  }
  return 'Error inesperado';
}

export const http = {
  get: <T>(path: string, signal?: AbortSignal) => request<T>('GET', path, { signal }),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, { body }),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, { body }),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, { body }),
  delete: <T>(path: string) => request<T>('DELETE', path),
};
