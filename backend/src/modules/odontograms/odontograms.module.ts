import { Module } from '@nestjs/common';
import { AppointmentsModule } from '../appointments/appointments.module';
import { OdontogramsController } from './odontograms.controller';
import { OdontogramsRepository } from './odontograms.repository';
import { OdontogramsService } from './odontograms.service';

// Odontograma de cada cita e historial del paciente.
@Module({
  imports: [AppointmentsModule],
  controllers: [OdontogramsController],
  providers: [OdontogramsService, OdontogramsRepository],
})
export class OdontogramsModule {}
