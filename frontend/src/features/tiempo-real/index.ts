// Feature tiempo-real: conexión WebSocket con el backend, avisos de cambios en las citas y el
// hook con el que cada pantalla se entera para recargar o actualizar lo que muestra.
export { TiempoRealProvider } from './TiempoRealProvider';
export { useAvisosDeCitas } from './useAvisosDeCitas';
export type { AvisoDeCita } from './tiempo-real-context';
