import { Injectable } from '@nestjs/common';
import { CurrentUserData } from '../../common/types/current-user';
import { AppointmentsService } from '../appointments/appointments.service';
import { HallazgoPedido, OdontogramView } from './domain/odontogram';
import { assertOdontogramaEditable, validarHallazgos } from './domain/odontogram-rules';
import { OdontogramsRepository } from './odontograms.repository';

// Odontograma de cada cita e historial del paciente. El acceso es el de la cita
// (AppointmentsService.findOne): paciente dueño, odontólogo asignado y ADMIN.
@Injectable()
export class OdontogramsService {
  constructor(
    private readonly odontograms: OdontogramsRepository,
    private readonly appointments: AppointmentsService,
  ) {}

  // Del más reciente al más antiguo, hasta la cita consultada: muestra cómo estaba la boca en
  // esa atención y antes.
  async historial(appointmentId: string, user: CurrentUserData): Promise<OdontogramView[]> {
    const cita = await this.appointments.findOne(appointmentId, user);
    return this.odontograms.findByPatientUntil(cita.paciente.id, cita.horaInicio);
  }

  async guardar(
    appointmentId: string,
    hallazgos: HallazgoPedido[],
    user: CurrentUserData,
  ): Promise<OdontogramView> {
    const cita = await this.appointments.findOne(appointmentId, user);
    assertOdontogramaEditable(cita);
    return this.odontograms.save(appointmentId, validarHallazgos(hallazgos));
  }
}
