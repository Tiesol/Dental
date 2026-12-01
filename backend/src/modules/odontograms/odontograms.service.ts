import { Injectable } from '@nestjs/common';
import { CurrentUserData } from '../../common/types/current-user';
import { AppointmentsService } from '../appointments/appointments.service';
import { HallazgoPedido, OdontogramView } from './domain/odontogram';
import { OdontogramsRepository } from './odontograms.repository';

@Injectable()
export class OdontogramsService {
  constructor(
    private readonly odontograms: OdontogramsRepository,
    private readonly appointments: AppointmentsService,
  ) {}

  historial(_appointmentId: string, _user: CurrentUserData): Promise<OdontogramView[]> {
    throw new Error('sin implementar');
  }

  guardar(
    _appointmentId: string,
    _hallazgos: HallazgoPedido[],
    _user: CurrentUserData,
  ): Promise<OdontogramView> {
    throw new Error('sin implementar');
  }
}
