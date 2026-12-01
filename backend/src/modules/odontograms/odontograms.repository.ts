import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { Hallazgo, OdontogramView } from './domain/odontogram';

// Mismo orden que validarHallazgos: pieza, superficie (las de pieza completa primero) y tipo.
const CON_DETALLE = {
  findings: {
    orderBy: [{ pieza: 'asc' }, { superficie: { sort: 'asc', nulls: 'first' } }, { tipo: 'asc' }],
  },
  appointment: {
    select: { horaInicio: true, dentist: { select: { id: true, nombre: true } } },
  },
} satisfies Prisma.OdontogramInclude;

type Fila = Prisma.OdontogramGetPayload<{ include: typeof CON_DETALLE }>;

function toView(fila: Fila): OdontogramView {
  return {
    id: fila.id,
    appointmentId: fila.appointmentId,
    fecha: fila.appointment.horaInicio,
    odontologo: fila.appointment.dentist,
    hallazgos: fila.findings.map(({ pieza, superficie, tipo }) => ({ pieza, superficie, tipo })),
    actualizadoEn: fila.updatedAt,
  };
}

@Injectable()
export class OdontogramsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByPatientUntil(patientId: string, hasta: Date): Promise<OdontogramView[]> {
    const filas = await this.prisma.odontogram.findMany({
      where: { appointment: { patientId, horaInicio: { lte: hasta } } },
      include: CON_DETALLE,
      orderBy: [{ appointment: { horaInicio: 'desc' } }, { id: 'asc' }],
    });
    return filas.map(toView);
  }

  // Un odontograma por cita: guardar de nuevo reemplaza sus hallazgos en una transacción.
  async save(appointmentId: string, hallazgos: Hallazgo[]): Promise<OdontogramView> {
    const fila = await this.prisma.$transaction(async (tx) => {
      const { id } = await tx.odontogram.upsert({
        where: { appointmentId },
        create: { appointmentId },
        update: { updatedAt: new Date() },
      });
      await tx.odontogramFinding.deleteMany({ where: { odontogramId: id } });
      await tx.odontogramFinding.createMany({
        data: hallazgos.map((h) => ({ ...h, odontogramId: id })),
      });
      return tx.odontogram.findUniqueOrThrow({ where: { id }, include: CON_DETALLE });
    });
    return toView(fila);
  }
}
