import { Injectable } from '@nestjs/common';
import { AppointmentView } from '../appointments/domain/appointment';
import { CambioDeCita, SesionTiempoReal } from './domain/evento-cita';

// Lo único que el servicio usa de un WebSocket.
export type Conexion = { readonly readyState: number; send(data: string): void };

@Injectable()
export class RealtimeService {
  registrar(_conexion: Conexion, _sesion: SesionTiempoReal): void {
    throw new Error('sin implementar');
  }

  quitar(_conexion: Conexion): void {
    throw new Error('sin implementar');
  }

  publicarCita(_cita: AppointmentView, _cambio: CambioDeCita, _actorUserId: string): void {
    throw new Error('sin implementar');
  }
}
