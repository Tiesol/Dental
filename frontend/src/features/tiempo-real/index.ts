// Feature tiempo-real: conexión WebSocket con el backend, avisos de cambios en las citas y el
// hook con el que cada pantalla se entera para recargar o actualizar lo que muestra.
export { RealtimeProvider } from './RealtimeProvider';
export { useAppointmentNotices } from './useAppointmentNotices';
export type { AppointmentNotice } from './realtime-context';
