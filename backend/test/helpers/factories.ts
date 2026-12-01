import { AppointmentStatus, DentalFinding, PrismaClient, ToothSurface } from '@prisma/client';
import { hash } from 'bcryptjs';

// Factories para tests de integración: crean filas reales con valores por defecto sensatos.

let contador = 0;
const siguiente = () => ++contador;

export async function crearPaciente(
  prisma: PrismaClient,
  overrides: { email?: string; password?: string; nombre?: string; apellido?: string } = {},
) {
  const n = siguiente();
  const password = overrides.password ?? 'secreta123';
  const user = await prisma.user.create({
    data: {
      email: overrides.email ?? `paciente${n}@mail.com`,
      passwordHash: await hash(password, 4),
      role: 'PACIENTE',
      patient: {
        create: { nombre: overrides.nombre ?? 'Paciente', apellido: overrides.apellido ?? `${n}` },
      },
    },
    include: { patient: true },
  });
  return { ...user, password };
}

export async function crearOdontologo(
  prisma: PrismaClient,
  overrides: { email?: string; password?: string; nombre?: string; especialidad?: string } = {},
) {
  const n = siguiente();
  const password = overrides.password ?? 'secreta123';
  const user = await prisma.user.create({
    data: {
      email: overrides.email ?? `odontologo${n}@mail.com`,
      passwordHash: await hash(password, 4),
      role: 'ODONTOLOGO',
      dentist: {
        create: {
          nombre: overrides.nombre ?? `Dr. Odontólogo ${n}`,
          especialidad: overrides.especialidad ?? 'Odontología general',
        },
      },
    },
    include: { dentist: true },
  });
  return { ...user, password };
}

export async function crearAdmin(
  prisma: PrismaClient,
  overrides: { email?: string; password?: string } = {},
) {
  const n = siguiente();
  const password = overrides.password ?? 'Admin12345';
  const user = await prisma.user.create({
    data: {
      email: overrides.email ?? `admin${n}@clinica.com`,
      passwordHash: await hash(password, 4),
      role: 'ADMIN',
    },
  });
  return { ...user, password };
}

export async function crearServicio(
  prisma: PrismaClient,
  overrides: { nombre?: string; duracionMin?: number } = {},
) {
  return prisma.service.create({
    data: {
      nombre: overrides.nombre ?? `Servicio ${siguiente()}`,
      descripcion: 'Servicio de prueba',
      duracionMin: overrides.duracionMin ?? 30,
    },
  });
}

// Crea una cita directamente en la BD, con un paciente y un servicio nuevos.
export async function crearCita(
  prisma: PrismaClient,
  datos: {
    dentistId: string;
    horaInicio: Date;
    horaFin: Date;
    estado?: AppointmentStatus;
    // Sin patientId se crea un paciente nuevo para la cita.
    patientId?: string;
  },
) {
  const patientId = datos.patientId ?? (await crearPaciente(prisma)).patient!.id;
  const servicio = await crearServicio(prisma);
  return prisma.appointment.create({
    data: {
      ...datos,
      patientId,
      serviceId: servicio.id,
    },
  });
}

export async function crearOdontograma(
  prisma: PrismaClient,
  datos: {
    appointmentId: string;
    hallazgos?: { pieza: number; superficie?: ToothSurface | null; tipo: DentalFinding }[];
  },
) {
  return prisma.odontogram.create({
    data: {
      appointmentId: datos.appointmentId,
      findings: {
        create: (datos.hallazgos ?? []).map(({ pieza, superficie, tipo }) => ({
          pieza,
          superficie: superficie ?? null,
          tipo,
        })),
      },
    },
  });
}
