import { INestApplication } from '@nestjs/common';
import { AppointmentStatus, PrismaClient } from '@prisma/client';
import request from 'supertest';
import { createTestApp } from '../helpers/app';
import { withToken, loginAs, apiPath } from '../helpers/auth';
import { resetDb } from '../helpers/db';
import {
  createAdmin,
  createAppointment,
  createOdontogram,
  createDentist,
  createPatient,
} from '../helpers/factories';

const MISSING_ID = '00000000-0000-4000-8000-000000000000';
type OdontogramBody = { appointmentId: string; hallazgos: unknown[] };

describe('Odontograma (integración)', () => {
  let app: INestApplication;
  const prisma = new PrismaClient();

  beforeAll(async () => {
    app = await createTestApp({ now: new Date('2026-11-09T14:00:00.000Z') });
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  beforeEach(() => resetDb(prisma));

  const http = () => request(app.getHttpServer());
  const history = (appointmentId: string, token: string) =>
    withToken(http().get(apiPath(`/appointments/${appointmentId}/odontograms`)), token);
  const save = (appointmentId: string, token: string, body: object) =>
    withToken(http().put(apiPath(`/appointments/${appointmentId}/odontogram`)), token).send(body);
  const appointmentIds = (res: request.Response) =>
    (res.body as OdontogramBody[]).map((o) => o.appointmentId);

  // Paciente con tres citas con la misma odontóloga: una de hace seis meses y otra de hace un
  // mes, ambas FINALIZADA y con odontograma, y la de hoy EN_ATENCION todavía sin odontograma.
  async function patientWithHistory() {
    const patient = await createPatient(prisma);
    const dentistUser = await createDentist(prisma, { nombre: 'Dra. Laura Gómez' });
    const appointment = (day: string, estado: AppointmentStatus) =>
      createAppointment(prisma, {
        dentistId: dentistUser.dentist!.id,
        patientId: patient.patient!.id,
        horaInicio: new Date(`${day}T13:00:00.000Z`),
        horaFin: new Date(`${day}T13:30:00.000Z`),
        estado,
      });
    const past = await appointment('2026-05-11', 'FINALIZADA');
    const recent = await appointment('2026-10-05', 'FINALIZADA');
    const current = await appointment('2026-11-09', 'EN_ATENCION');
    await createOdontogram(prisma, {
      appointmentId: past.id,
      findings: [{ pieza: 16, superficie: 'OCLUSAL', tipo: 'CARIES' }],
    });
    await createOdontogram(prisma, {
      appointmentId: recent.id,
      findings: [
        { pieza: 16, superficie: 'OCLUSAL', tipo: 'OBTURACION' },
        { pieza: 38, tipo: 'AUSENTE' },
      ],
    });
    return {
      patient,
      dentistUser,
      past,
      recent,
      current,
      patientToken: await loginAs(app, patient),
      dentistToken: await loginAs(app, dentistUser),
    };
  }

  describe('GET /appointments/:id/odontograms', () => {
    it('responde 401 sin token', async () => {
      const { current } = await patientWithHistory();

      await http()
        .get(apiPath(`/appointments/${current.id}/odontograms`))
        .expect(401);
    });

    it('la odontóloga ve el historial del paciente, del más reciente al más antiguo', async () => {
      const { current, recent, past, dentistUser, dentistToken } = await patientWithHistory();

      const res = await history(current.id, dentistToken).expect(200);

      expect(appointmentIds(res)).toEqual([recent.id, past.id]);
      expect(res.body[0]).toEqual({
        id: expect.any(String),
        appointmentId: recent.id,
        fecha: '2026-10-05T13:00:00.000Z',
        odontologo: { id: dentistUser.dentist!.id, nombre: 'Dra. Laura Gómez' },
        hallazgos: [
          { pieza: 16, superficie: 'OCLUSAL', tipo: 'OBTURACION' },
          { pieza: 38, superficie: null, tipo: 'AUSENTE' },
        ],
        actualizadoEn: expect.any(String),
      });
    });

    it('desde una cita anterior se ve el estado de la boca solo hasta esa cita', async () => {
      const { recent, past, patientToken } = await patientWithHistory();

      const res = await history(recent.id, patientToken).expect(200);

      expect(appointmentIds(res)).toEqual([recent.id, past.id]);
      expect(appointmentIds(await history(past.id, patientToken).expect(200))).toEqual([past.id]);
    });

    it('no mezcla odontogramas de otro paciente', async () => {
      const { current, recent, past, dentistToken, dentistUser } = await patientWithHistory();
      const foreign = await createAppointment(prisma, {
        dentistId: dentistUser.dentist!.id,
        horaInicio: new Date('2026-10-06T13:00:00.000Z'),
        horaFin: new Date('2026-10-06T13:30:00.000Z'),
        estado: 'FINALIZADA',
      });
      await createOdontogram(prisma, { appointmentId: foreign.id });

      const res = await history(current.id, dentistToken).expect(200);

      expect(appointmentIds(res)).toEqual([recent.id, past.id]);
    });

    it('el paciente dueño y el ADMIN lo ven', async () => {
      const { current, patientToken } = await patientWithHistory();
      const adminToken = await loginAs(app, await createAdmin(prisma));

      await history(current.id, patientToken).expect(200);
      await history(current.id, adminToken).expect(200);
    });

    it('otro paciente y otro odontólogo reciben 403', async () => {
      const { current } = await patientWithHistory();
      const otherPatient = await loginAs(app, await createPatient(prisma));
      const otherDentist = await loginAs(app, await createDentist(prisma));

      await history(current.id, otherPatient).expect(403);
      await history(current.id, otherDentist).expect(403);
    });

    it('responde 404 si la cita no existe', async () => {
      const { dentistToken } = await patientWithHistory();

      await history(MISSING_ID, dentistToken).expect(404);
    });
  });

  describe('PUT /appointments/:id/odontogram', () => {
    const FINDINGS = [
      { pieza: 26, superficie: 'DISTAL', tipo: 'CARIES' },
      { pieza: 16, superficie: 'OCLUSAL', tipo: 'OBTURACION' },
      { pieza: 38, tipo: 'AUSENTE' },
    ];

    it('la odontóloga asignada lo guarda durante la atención y pasa a ser el más reciente', async () => {
      const { current, recent, past, dentistToken } = await patientWithHistory();

      const res = await save(current.id, dentistToken, { hallazgos: FINDINGS }).expect(200);

      expect(res.body).toMatchObject({
        appointmentId: current.id,
        fecha: '2026-11-09T13:00:00.000Z',
        hallazgos: [
          { pieza: 16, superficie: 'OCLUSAL', tipo: 'OBTURACION' },
          { pieza: 26, superficie: 'DISTAL', tipo: 'CARIES' },
          { pieza: 38, superficie: null, tipo: 'AUSENTE' },
        ],
      });
      const after = await history(current.id, dentistToken).expect(200);
      expect(appointmentIds(after)).toEqual([current.id, recent.id, past.id]);
    });

    it('volver a guardar reemplaza los hallazgos de la cita, sin duplicarla', async () => {
      const { current, dentistToken } = await patientWithHistory();
      await save(current.id, dentistToken, { hallazgos: FINDINGS }).expect(200);

      await save(current.id, dentistToken, {
        hallazgos: [{ pieza: 11, tipo: 'CORONA' }],
      }).expect(200);

      const odontogram = await prisma.odontogram.findUniqueOrThrow({
        where: { appointmentId: current.id },
        include: { findings: true },
      });
      expect(odontogram.findings).toEqual([
        expect.objectContaining({ pieza: 11, superficie: null, tipo: 'CORONA' }),
      ]);
    });

    it.each<AppointmentStatus>(['CONFIRMADA', 'FINALIZADA'])(
      'responde 409 si la cita está %s',
      async (estado) => {
        const { dentistUser, dentistToken } = await patientWithHistory();
        const appointment = await createAppointment(prisma, {
          dentistId: dentistUser.dentist!.id,
          horaInicio: new Date('2026-11-12T13:00:00.000Z'),
          horaFin: new Date('2026-11-12T13:30:00.000Z'),
          estado,
        });

        const res = await save(appointment.id, dentistToken, { hallazgos: FINDINGS }).expect(409);

        expect(res.body.error).toBe('ODONTOGRAMA_FUERA_DE_ATENCION');
        expect(await prisma.odontogram.count({ where: { appointmentId: appointment.id } })).toBe(0);
      },
    );

    it('rechaza hallazgos que no cumplen las reglas, sin guardar nada', async () => {
      const { current, dentistToken } = await patientWithHistory();

      const res = await save(current.id, dentistToken, {
        hallazgos: [
          { pieza: 19, tipo: 'AUSENTE' },
          { pieza: 16, tipo: 'CARIES' },
        ],
      }).expect(400);

      expect(res.body.error).toBe('ODONTOGRAMA_INVALIDO');
      expect(res.body.details.problemas).toHaveLength(2);
      expect(await prisma.odontogram.count({ where: { appointmentId: current.id } })).toBe(0);
    });

    it.each([
      ['sin la lista de hallazgos', {}],
      ['con una pieza que no es un número', { hallazgos: [{ pieza: 'muela', tipo: 'CARIES' }] }],
      ['con un tipo desconocido', { hallazgos: [{ pieza: 16, tipo: 'BRACKET' }] }],
      [
        'con una superficie desconocida',
        { hallazgos: [{ pieza: 16, superficie: 'ARRIBA', tipo: 'CARIES' }] },
      ],
      ['con un campo extra', { hallazgos: [], notas: 'x' }],
    ])('responde 400 %s', async (_caso, body) => {
      const { current, dentistToken } = await patientWithHistory();

      await save(current.id, dentistToken, body).expect(400);
    });

    it('otro odontólogo recibe 403', async () => {
      const { current } = await patientWithHistory();
      const other = await loginAs(app, await createDentist(prisma));

      await save(current.id, other, { hallazgos: FINDINGS }).expect(403);
    });

    it('el paciente y el ADMIN no lo editan (403)', async () => {
      const { current, patientToken } = await patientWithHistory();
      const adminToken = await loginAs(app, await createAdmin(prisma));

      await save(current.id, patientToken, { hallazgos: FINDINGS }).expect(403);
      await save(current.id, adminToken, { hallazgos: FINDINGS }).expect(403);
    });

    it('responde 401 sin token', async () => {
      const { current } = await patientWithHistory();

      await http()
        .put(apiPath(`/appointments/${current.id}/odontogram`))
        .send({ hallazgos: [] })
        .expect(401);
    });
  });

  describe('restricciones de la base de datos', () => {
    it('rechazan una pieza fuera de la notación FDI y una superficie que no corresponde', async () => {
      const { past } = await patientWithHistory();
      const { id: odontogramId } = await prisma.odontogram.findUniqueOrThrow({
        where: { appointmentId: past.id },
      });

      await expect(
        prisma.odontogramFinding.create({ data: { odontogramId, pieza: 19, tipo: 'AUSENTE' } }),
      ).rejects.toThrow();
      await expect(
        prisma.odontogramFinding.create({ data: { odontogramId, pieza: 16, tipo: 'CARIES' } }),
      ).rejects.toThrow();
      await expect(
        prisma.odontogramFinding.create({
          data: { odontogramId, pieza: 16, superficie: 'MESIAL', tipo: 'CORONA' },
        }),
      ).rejects.toThrow();
    });

    it('no repiten un hallazgo de pieza completa', async () => {
      const { past } = await patientWithHistory();
      const { id: odontogramId } = await prisma.odontogram.findUniqueOrThrow({
        where: { appointmentId: past.id },
      });
      await prisma.odontogramFinding.create({ data: { odontogramId, pieza: 11, tipo: 'CORONA' } });

      await expect(
        prisma.odontogramFinding.create({ data: { odontogramId, pieza: 11, tipo: 'CORONA' } }),
      ).rejects.toThrow();
    });
  });
});
