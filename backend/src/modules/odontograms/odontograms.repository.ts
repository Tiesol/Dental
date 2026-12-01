import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Hallazgo, OdontogramView } from './domain/odontogram';

@Injectable()
export class OdontogramsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByPatientUntil(_patientId: string, _hasta: Date): Promise<OdontogramView[]> {
    throw new Error('sin implementar');
  }

  save(_appointmentId: string, _hallazgos: Hallazgo[]): Promise<OdontogramView> {
    throw new Error('sin implementar');
  }
}
