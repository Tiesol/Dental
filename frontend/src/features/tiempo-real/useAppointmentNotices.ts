import { useContext, useEffect, useEffectEvent } from 'react';
import { RealtimeContext, type AppointmentNotice } from './realtime-context';

// Llama a `onNotice` con cada aviso de cita que llega por el WebSocket (y tras una reconexión).
// Sin RealtimeProvider no hace nada: la pantalla sigue funcionando, solo que sin avisos.
export function useAppointmentNotices(onNotice: (notice: AppointmentNotice) => void): void {
  const context = useContext(RealtimeContext);
  const receive = useEffectEvent(onNotice);

  useEffect(() => context?.subscribe((notice) => receive(notice)), [context]);
}
