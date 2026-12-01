import { DentalFinding, PrismaClient, ToothSurface } from '@prisma/client';
import { hash } from 'bcryptjs';

// Datos mínimos para desarrollo: un ADMIN y dos odontólogos, más una paciente de demostración
// con historial de odontogramas. Los demás pacientes se registran desde el frontend o con
// POST /api/v1/auth/register.
const prisma = new PrismaClient();

const timeRange = (from: number, until: number): [number, number] => [from * 60, until * 60];

// Instante de un día relativo a hoy, a una hora de la clínica (La Paz, UTC-4, sin horario de
// verano). 07:00 queda fuera del horario de atención: las citas de la demo no ocupan turnos.
function dayInClinic(daysFromToday: number, time: string): Date {
  const clinicToday = new Date(Date.now() - 4 * 60 * 60 * 1000);
  clinicToday.setUTCDate(clinicToday.getUTCDate() + daysFromToday);
  return new Date(`${clinicToday.toISOString().slice(0, 10)}T${time}:00-04:00`);
}

type SeedFinding = [pieza: number, superficie: ToothSurface | null, tipo: DentalFinding];

function nextFridayUtc(utcHour: number): Date {
  const date = new Date();
  const FRIDAY = 5;
  const daysUntilFriday = (FRIDAY - date.getUTCDay() + 7) % 7 || 7;
  date.setUTCDate(date.getUTCDate() + daysUntilFriday);
  date.setUTCHours(utcHour, 0, 0, 0);
  return date;
}

async function main() {
  const admin = await prisma.user.upsert({
    where: { email: 'admin@clinica.com' },
    update: {},
    create: {
      email: 'admin@clinica.com',
      role: 'ADMIN',
      passwordHash: await hash('Admin12345', 10),
    },
  });

  const dentist = await prisma.user.upsert({
    where: { email: 'odontologo@clinica.com' },
    update: {},
    create: {
      email: 'odontologo@clinica.com',
      role: 'ODONTOLOGO',
      passwordHash: await hash('Odontologo12345', 10),
      dentist: {
        create: { nombre: 'Dra. Laura Gómez', especialidad: 'Odontología general' },
      },
    },
  });

  // Catálogo inicial con los ejemplos del PDF (sección 3). Precios referenciales opcionales.
  const services = [
    {
      nombre: 'Limpieza dental',
      descripcion: 'Profilaxis y eliminación de sarro y placa bacteriana.',
      duracionMin: 30,
      precioReferencial: 150,
    },
    {
      nombre: 'Consulta y diagnóstico',
      descripcion: 'Evaluación general de la salud bucal y plan de tratamiento.',
      duracionMin: 30,
      precioReferencial: 100,
    },
    {
      nombre: 'Ortodoncia',
      descripcion: 'Control y ajuste de tratamiento de ortodoncia.',
      duracionMin: 45,
      precioReferencial: null,
    },
    {
      nombre: 'Extracción dental',
      descripcion: 'Extracción simple de una pieza dental.',
      duracionMin: 60,
      precioReferencial: 250,
    },
    {
      nombre: 'Blanqueamiento',
      descripcion: 'Blanqueamiento dental en consultorio.',
      duracionMin: 90,
      precioReferencial: 600,
    },
  ];
  for (const service of services) {
    await prisma.service.upsert({
      where: { nombre: service.nombre },
      update: {},
      create: service,
    });
  }

  // Segundo odontólogo, para tener con quién comparar al filtrar por servicio.
  const orthodontist = await prisma.user.upsert({
    where: { email: 'ortodoncista@clinica.com' },
    update: {},
    create: {
      email: 'ortodoncista@clinica.com',
      role: 'ODONTOLOGO',
      passwordHash: await hash('Odontologo12345', 10),
      dentist: { create: { nombre: 'Dr. Carlos Rojas', especialidad: 'Ortodoncia' } },
    },
  });

  // Servicios que realiza cada odontólogo (PDF sección 4). upsert: el seed se puede repetir.
  const assignments: Record<string, string[]> = {
    [dentist.id]: ['Limpieza dental', 'Consulta y diagnóstico', 'Extracción dental'],
    [orthodontist.id]: ['Consulta y diagnóstico', 'Ortodoncia', 'Blanqueamiento'],
  };
  for (const [userId, names] of Object.entries(assignments)) {
    const dentist = await prisma.dentist.findUniqueOrThrow({ where: { userId } });
    for (const name of names) {
      const service = await prisma.service.findUniqueOrThrow({ where: { nombre: name } });
      await prisma.dentistService.upsert({
        where: { dentistId_serviceId: { dentistId: dentist.id, serviceId: service.id } },
        update: {},
        create: { dentistId: dentist.id, serviceId: service.id },
      });
    }
  }

  // Horarios de atención en minutos desde las 00:00 en la zona de la clínica (PDF sección 5).
  const MONDAY_TO_FRIDAY = [1, 2, 3, 4, 5];
  const schedule: Record<string, { days: number[]; timeRanges: [number, number][] }> = {
    [dentist.id]: { days: MONDAY_TO_FRIDAY, timeRanges: [timeRange(8, 12), timeRange(14, 18)] },
    [orthodontist.id]: { days: [1, 3, 5], timeRanges: [timeRange(9, 13), timeRange(15, 19)] },
  };
  for (const [userId, { days, timeRanges }] of Object.entries(schedule)) {
    const dentist = await prisma.dentist.findUniqueOrThrow({ where: { userId } });
    if ((await prisma.availabilityRule.count({ where: { dentistId: dentist.id } })) > 0) continue;
    await prisma.availabilityRule.createMany({
      data: days.flatMap((weekday) =>
        timeRanges.map(([startMinute, endMinute]) => ({
          dentistId: dentist.id,
          diaSemana: weekday,
          minutoInicio: startMinute,
          minutoFin: endMinute,
        })),
      ),
    });
  }

  // Un bloque no disponible de ejemplo: el próximo viernes de 10:00 a 11:00 (La Paz, UTC-4).
  const laura = await prisma.dentist.findUniqueOrThrow({ where: { userId: dentist.id } });
  if ((await prisma.unavailableBlock.count({ where: { dentistId: laura.id } })) === 0) {
    const start = nextFridayUtc(14);
    await prisma.unavailableBlock.create({
      data: {
        dentistId: laura.id,
        inicio: start,
        fin: new Date(start.getTime() + 60 * 60 * 1000),
        motivo: 'Reunión de equipo',
      },
    });
  }

  const demoPatient = await seedDemoPatient(laura.id);

  console.log(
    `Seed listo: ${admin.email}, ${dentist.email}, ${orthodontist.email}, ${demoPatient}, ` +
      `${services.length} servicios y horarios de atención`,
  );
}

// Paciente con tres odontogramas con la Dra. Laura Gómez: uno de hace seis meses, otro de hace
// un mes y el de la cita de hoy, que está EN_ATENCION. Además, una cita PENDIENTE la próxima
// semana para probar los avisos en tiempo real (el ADMIN la confirma y la paciente lo ve sin
// recargar). Sus citas se recrean en cada corrida para que las fechas sigan siendo relativas a hoy.
async function seedDemoPatient(dentistId: string): Promise<string> {
  const user = await prisma.user.upsert({
    where: { email: 'mariana@mail.com' },
    update: {},
    create: {
      email: 'mariana@mail.com',
      passwordHash: await hash('Paciente12345', 10),
      role: 'PACIENTE',
      patient: { create: { nombre: 'Mariana', apellido: 'Quispe', telefono: '70012345' } },
    },
    include: { patient: true },
  });
  const patientId = user.patient!.id;

  const previous = await prisma.appointment.findMany({
    where: { patientId },
    select: { id: true },
  });
  const ids = previous.map(({ id }) => id);
  await prisma.odontogram.deleteMany({ where: { appointmentId: { in: ids } } });
  await prisma.observation.deleteMany({ where: { appointmentId: { in: ids } } });
  await prisma.appointment.deleteMany({ where: { id: { in: ids } } });

  const consultation = await prisma.service.findUniqueOrThrow({
    where: { nombre: 'Consulta y diagnóstico' },
  });
  const appointment = async (
    daysFromToday: number,
    estado: 'PENDIENTE' | 'EN_ATENCION' | 'FINALIZADA',
    observation: string | null,
    findings: SeedFinding[] | null,
  ) => {
    const horaInicio = dayInClinic(daysFromToday, '07:00');
    await prisma.appointment.create({
      data: {
        patientId,
        dentistId,
        serviceId: consultation.id,
        horaInicio,
        horaFin: new Date(horaInicio.getTime() + consultation.duracionMin * 60 * 1000),
        estado,
        ...(observation ? { observation: { create: { texto: observation } } } : {}),
        ...(findings
          ? {
              odontogram: {
                create: {
                  findings: {
                    create: findings.map(([pieza, superficie, tipo]) => ({
                      pieza,
                      superficie,
                      tipo,
                    })),
                  },
                },
              },
            }
          : {}),
      },
    });
  };

  await appointment(-182, 'FINALIZADA', 'Primera consulta: caries en 16 y 36; extraer el 48.', [
    [16, 'OCLUSAL', 'CARIES'],
    [36, 'OCLUSAL', 'CARIES'],
    [38, null, 'AUSENTE'],
    [46, 'OCLUSAL', 'SELLANTE'],
    [48, null, 'EXTRACCION_INDICADA'],
  ]);
  await appointment(
    -30,
    'FINALIZADA',
    'Se obturaron 16 y 36 y se extrajo el 48. Caries nueva en 26.',
    [
      [16, 'OCLUSAL', 'OBTURACION'],
      [26, 'MESIAL', 'CARIES'],
      [36, 'OCLUSAL', 'OBTURACION'],
      [38, null, 'AUSENTE'],
      [46, 'OCLUSAL', 'SELLANTE'],
      [48, null, 'AUSENTE'],
    ],
  );
  await appointment(0, 'EN_ATENCION', null, [
    [11, null, 'FRACTURA'],
    [16, 'OCLUSAL', 'OBTURACION'],
    [26, 'MESIAL', 'OBTURACION'],
    [36, 'OCLUSAL', 'OBTURACION'],
    [38, null, 'AUSENTE'],
    [46, 'OCLUSAL', 'SELLANTE'],
    [48, null, 'AUSENTE'],
  ]);
  await appointment(7, 'PENDIENTE', null, null);

  return user.email;
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
