import { Injectable } from '@nestjs/common';
import { AppointmentView } from '../appointments/domain/appointment';
import { CambioDeCita, SesionTiempoReal, eventoParaSesion } from './domain/evento-cita';

// Lo único que el servicio usa de un WebSocket.
export type Conexion = { readonly readyState: number; send(data: string): void };

const ABIERTA = 1;

// Conexiones autenticadas y publicación de avisos. Vive en memoria del proceso: con una sola
// instancia de la API alcanza (con varias haría falta un bus compartido, p. ej. Redis).
@Injectable()
export class RealtimeService {
  private readonly sesiones = new Map<Conexion, SesionTiempoReal>();

  registrar(conexion: Conexion, sesion: SesionTiempoReal): void {
    this.sesiones.set(conexion, sesion);
  }

  quitar(conexion: Conexion): void {
    this.sesiones.delete(conexion);
  }

  // Se llama después de confirmar la transacción: nunca se avisa de un cambio que no quedó.
  publicarCita(cita: AppointmentView, cambio: CambioDeCita, actorUserId: string): void {
    for (const [conexion, sesion] of this.sesiones) {
      const evento = eventoParaSesion(sesion, cita, cambio, actorUserId);
      if (evento && conexion.readyState === ABIERTA) {
        conexion.send(JSON.stringify(evento));
      }
    }
  }
}
