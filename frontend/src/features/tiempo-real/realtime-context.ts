import { createContext } from 'react';
import type { AppointmentEvent } from '@/api/realtime';

// Lo que reciben las pantallas: el aviso de una cita, o que se recuperó la conexión (pudo
// perderse algún aviso mientras estaba cortada y conviene recargar).
export type AppointmentNotice =
  { kind: 'appointment'; event: AppointmentEvent } | { kind: 'reconnected' };

export type RealtimeContextValue = {
  subscribe: (onNotice: (notice: AppointmentNotice) => void) => () => void;
};

export const RealtimeContext = createContext<RealtimeContextValue | null>(null);
