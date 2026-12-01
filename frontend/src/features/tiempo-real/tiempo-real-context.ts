import { createContext } from 'react';
import type { EventoCita } from '@/api/tiempo-real';

// Lo que reciben las pantallas: el aviso de una cita, o que se recuperó la conexión (pudo
// perderse algún aviso mientras estaba cortada y conviene recargar).
export type AvisoDeCita = { tipo: 'cita'; evento: EventoCita } | { tipo: 'reconexion' };

export type TiempoRealContextValue = {
  suscribir: (alRecibir: (aviso: AvisoDeCita) => void) => () => void;
};

export const TiempoRealContext = createContext<TiempoRealContextValue | null>(null);
