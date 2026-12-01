import { Injectable } from '@nestjs/common';
import { AppointmentView } from '../appointments/domain/appointment';
import { AppointmentChange, RealtimeSession, eventForSession } from './domain/appointment-event';

// Lo único que el servicio usa de un WebSocket.
export type Connection = { readonly readyState: number; send(data: string): void };

const OPEN = 1;

// Conexiones autenticadas y publicación de avisos. Vive en memoria del proceso: con una sola
// instancia de la API alcanza (con varias haría falta un bus compartido, p. ej. Redis).
@Injectable()
export class RealtimeService {
  private readonly sessions = new Map<Connection, RealtimeSession>();

  register(connection: Connection, session: RealtimeSession): void {
    this.sessions.set(connection, session);
  }

  remove(connection: Connection): void {
    this.sessions.delete(connection);
  }

  // Se llama después de confirmar la transacción: nunca se avisa de un cambio que no quedó.
  publishAppointment(
    appointment: AppointmentView,
    change: AppointmentChange,
    actorUserId: string,
  ): void {
    for (const [connection, session] of this.sessions) {
      const event = eventForSession(session, appointment, change, actorUserId);
      if (event && connection.readyState === OPEN) {
        connection.send(JSON.stringify(event));
      }
    }
  }
}
