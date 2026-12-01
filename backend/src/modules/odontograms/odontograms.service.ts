import { Injectable } from '@nestjs/common';
import { CurrentUserData } from '../../common/types/current-user';
import { AppointmentsService } from '../appointments/appointments.service';
import { RequestedFinding, OdontogramView } from './domain/odontogram';
import { assertOdontogramEditable, validateFindings } from './domain/odontogram-rules';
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
  async history(appointmentId: string, user: CurrentUserData): Promise<OdontogramView[]> {
    const appointment = await this.appointments.findOne(appointmentId, user);
    return this.odontograms.findByPatientUntil(appointment.paciente.id, appointment.horaInicio);
  }

  async save(
    appointmentId: string,
    hallazgos: RequestedFinding[],
    user: CurrentUserData,
  ): Promise<OdontogramView> {
    const appointment = await this.appointments.findOne(appointmentId, user);
    assertOdontogramEditable(appointment);
    return this.odontograms.save(appointmentId, validateFindings(hallazgos));
  }
}
