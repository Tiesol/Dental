import { useContext, useEffect, useEffectEvent } from 'react';
import { TiempoRealContext, type AvisoDeCita } from './tiempo-real-context';

// Llama a `alRecibir` con cada aviso de cita que llega por el WebSocket (y tras una reconexión).
// Sin TiempoRealProvider no hace nada: la pantalla sigue funcionando, solo que sin avisos.
export function useAvisosDeCitas(alRecibir: (aviso: AvisoDeCita) => void): void {
  const contexto = useContext(TiempoRealContext);
  const recibir = useEffectEvent(alRecibir);

  useEffect(() => contexto?.suscribir((aviso) => recibir(aviso)), [contexto]);
}
