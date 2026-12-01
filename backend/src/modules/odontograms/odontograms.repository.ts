import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { Finding, OdontogramView } from './domain/odontogram';

// Mismo orden que validateFindings: pieza, superficie (las de pieza completa primero) y tipo.
const WITH_DETAILS = {
  findings: {
    orderBy: [{ pieza: 'asc' }, { superficie: { sort: 'asc', nulls: 'first' } }, { tipo: 'asc' }],
  },
  appointment: {
    select: { horaInicio: true, dentist: { select: { id: true, nombre: true } } },
  },
} satisfies Prisma.OdontogramInclude;

type Row = Prisma.OdontogramGetPayload<{ include: typeof WITH_DETAILS }>;

function toView(row: Row): OdontogramView {
  return {
    id: row.id,
    appointmentId: row.appointmentId,
    fecha: row.appointment.horaInicio,
    odontologo: row.appointment.dentist,
    hallazgos: row.findings.map(({ pieza, superficie, tipo }) => ({ pieza, superficie, tipo })),
    actualizadoEn: row.updatedAt,
  };
}

@Injectable()
export class OdontogramsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByPatientUntil(patientId: string, until: Date): Promise<OdontogramView[]> {
    const rows = await this.prisma.odontogram.findMany({
      where: { appointment: { patientId, horaInicio: { lte: until } } },
      include: WITH_DETAILS,
      orderBy: [{ appointment: { horaInicio: 'desc' } }, { id: 'asc' }],
    });
    return rows.map(toView);
  }

  // Un odontograma por cita: guardar de nuevo reemplaza sus hallazgos en una transacción.
  async save(appointmentId: string, hallazgos: Finding[]): Promise<OdontogramView> {
    const row = await this.prisma.$transaction(async (tx) => {
      const { id } = await tx.odontogram.upsert({
        where: { appointmentId },
        create: { appointmentId },
        update: { updatedAt: new Date() },
      });
      await tx.odontogramFinding.deleteMany({ where: { odontogramId: id } });
      await tx.odontogramFinding.createMany({
        data: hallazgos.map((h) => ({ ...h, odontogramId: id })),
      });
      return tx.odontogram.findUniqueOrThrow({ where: { id }, include: WITH_DETAILS });
    });
    return toView(row);
  }
}
