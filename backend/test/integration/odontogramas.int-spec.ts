import { INestApplication } from '@nestjs/common';
import { AppointmentStatus, PrismaClient } from '@prisma/client';
import request from 'supertest';
import { createTestApp } from '../helpers/app';
import { conToken, loginComo, ruta } from '../helpers/auth';
import { resetDb } from '../helpers/db';
import {
  crearAdmin,
  crearCita,
  crearOdontograma,
  crearOdontologo,
  crearPaciente,
} from '../helpers/factories';

const ID_INEXISTENTE = '00000000-0000-4000-8000-000000000000';
type OdontogramaRespuesta = { appointmentId: string; hallazgos: unknown[] };

describe('Odontograma (integración)', () => {
  let app: INestApplication;
  const prisma = new PrismaClient();

  beforeAll(async () => {
    app = await createTestApp({ ahora: new Date('2026-11-09T14:00:00.000Z') });
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  beforeEach(() => resetDb(prisma));

  const http = () => request(app.getHttpServer());
  const historial = (citaId: string, token: string) =>
    conToken(http().get(ruta(`/appointments/${citaId}/odontograms`)), token);
  const guardar = (citaId: string, token: string, body: object) =>
    conToken(http().put(ruta(`/appointments/${citaId}/odontogram`)), token).send(body);
  const citasDe = (res: request.Response) =>
    (res.body as OdontogramaRespuesta[]).map((o) => o.appointmentId);

  // Paciente con tres citas con la misma odontóloga: una de hace seis meses y otra de hace un
  // mes, ambas FINALIZADA y con odontograma, y la de hoy EN_ATENCION todavía sin odontograma.
  async function pacienteConHistorial() {
    const paciente = await crearPaciente(prisma);
    const odontologa = await crearOdontologo(prisma, { nombre: 'Dra. Laura Gómez' });
    const cita = (dia: string, estado: AppointmentStatus) =>
      crearCita(prisma, {
        dentistId: odontologa.dentist!.id,
        patientId: paciente.patient!.id,
        horaInicio: new Date(`${dia}T13:00:00.000Z`),
        horaFin: new Date(`${dia}T13:30:00.000Z`),
        estado,
      });
    const pasada = await cita('2026-05-11', 'FINALIZADA');
    const reciente = await cita('2026-10-05', 'FINALIZADA');
    const actual = await cita('2026-11-09', 'EN_ATENCION');
    await crearOdontograma(prisma, {
      appointmentId: pasada.id,
      hallazgos: [{ pieza: 16, superficie: 'OCLUSAL', tipo: 'CARIES' }],
    });
    await crearOdontograma(prisma, {
      appointmentId: reciente.id,
      hallazgos: [
        { pieza: 16, superficie: 'OCLUSAL', tipo: 'OBTURACION' },
        { pieza: 38, tipo: 'AUSENTE' },
      ],
    });
    return {
      paciente,
      odontologa,
      pasada,
      reciente,
      actual,
      tokenPaciente: await loginComo(app, paciente),
      tokenOdontologa: await loginComo(app, odontologa),
    };
  }

  describe('GET /appointments/:id/odontograms', () => {
    it('responde 401 sin token', async () => {
      const { actual } = await pacienteConHistorial();

      await http()
        .get(ruta(`/appointments/${actual.id}/odontograms`))
        .expect(401);
    });

    it('la odontóloga ve el historial del paciente, del más reciente al más antiguo', async () => {
      const { actual, reciente, pasada, odontologa, tokenOdontologa } =
        await pacienteConHistorial();

      const res = await historial(actual.id, tokenOdontologa).expect(200);

      expect(citasDe(res)).toEqual([reciente.id, pasada.id]);
      expect(res.body[0]).toEqual({
        id: expect.any(String),
        appointmentId: reciente.id,
        fecha: '2026-10-05T13:00:00.000Z',
        odontologo: { id: odontologa.dentist!.id, nombre: 'Dra. Laura Gómez' },
        hallazgos: [
          { pieza: 16, superficie: 'OCLUSAL', tipo: 'OBTURACION' },
          { pieza: 38, superficie: null, tipo: 'AUSENTE' },
        ],
        actualizadoEn: expect.any(String),
      });
    });

    it('desde una cita anterior se ve el estado de la boca solo hasta esa cita', async () => {
      const { reciente, pasada, tokenPaciente } = await pacienteConHistorial();

      const res = await historial(reciente.id, tokenPaciente).expect(200);

      expect(citasDe(res)).toEqual([reciente.id, pasada.id]);
      expect(citasDe(await historial(pasada.id, tokenPaciente).expect(200))).toEqual([pasada.id]);
    });

    it('no mezcla odontogramas de otro paciente', async () => {
      const { actual, reciente, pasada, tokenOdontologa, odontologa } =
        await pacienteConHistorial();
      const ajena = await crearCita(prisma, {
        dentistId: odontologa.dentist!.id,
        horaInicio: new Date('2026-10-06T13:00:00.000Z'),
        horaFin: new Date('2026-10-06T13:30:00.000Z'),
        estado: 'FINALIZADA',
      });
      await crearOdontograma(prisma, { appointmentId: ajena.id });

      const res = await historial(actual.id, tokenOdontologa).expect(200);

      expect(citasDe(res)).toEqual([reciente.id, pasada.id]);
    });

    it('el paciente dueño y el ADMIN lo ven', async () => {
      const { actual, tokenPaciente } = await pacienteConHistorial();
      const tokenAdmin = await loginComo(app, await crearAdmin(prisma));

      await historial(actual.id, tokenPaciente).expect(200);
      await historial(actual.id, tokenAdmin).expect(200);
    });

    it('otro paciente y otro odontólogo reciben 403', async () => {
      const { actual } = await pacienteConHistorial();
      const otroPaciente = await loginComo(app, await crearPaciente(prisma));
      const otroOdontologo = await loginComo(app, await crearOdontologo(prisma));

      await historial(actual.id, otroPaciente).expect(403);
      await historial(actual.id, otroOdontologo).expect(403);
    });

    it('responde 404 si la cita no existe', async () => {
      const { tokenOdontologa } = await pacienteConHistorial();

      await historial(ID_INEXISTENTE, tokenOdontologa).expect(404);
    });
  });

  describe('PUT /appointments/:id/odontogram', () => {
    const HALLAZGOS = [
      { pieza: 26, superficie: 'DISTAL', tipo: 'CARIES' },
      { pieza: 16, superficie: 'OCLUSAL', tipo: 'OBTURACION' },
      { pieza: 38, tipo: 'AUSENTE' },
    ];

    it('la odontóloga asignada lo guarda durante la atención y pasa a ser el más reciente', async () => {
      const { actual, reciente, pasada, tokenOdontologa } = await pacienteConHistorial();

      const res = await guardar(actual.id, tokenOdontologa, { hallazgos: HALLAZGOS }).expect(200);

      expect(res.body).toMatchObject({
        appointmentId: actual.id,
        fecha: '2026-11-09T13:00:00.000Z',
        hallazgos: [
          { pieza: 16, superficie: 'OCLUSAL', tipo: 'OBTURACION' },
          { pieza: 26, superficie: 'DISTAL', tipo: 'CARIES' },
          { pieza: 38, superficie: null, tipo: 'AUSENTE' },
        ],
      });
      const despues = await historial(actual.id, tokenOdontologa).expect(200);
      expect(citasDe(despues)).toEqual([actual.id, reciente.id, pasada.id]);
    });

    it('volver a guardar reemplaza los hallazgos de la cita, sin duplicarla', async () => {
      const { actual, tokenOdontologa } = await pacienteConHistorial();
      await guardar(actual.id, tokenOdontologa, { hallazgos: HALLAZGOS }).expect(200);

      await guardar(actual.id, tokenOdontologa, {
        hallazgos: [{ pieza: 11, tipo: 'CORONA' }],
      }).expect(200);

      const odontograma = await prisma.odontogram.findUniqueOrThrow({
        where: { appointmentId: actual.id },
        include: { findings: true },
      });
      expect(odontograma.findings).toEqual([
        expect.objectContaining({ pieza: 11, superficie: null, tipo: 'CORONA' }),
      ]);
    });

    it.each<AppointmentStatus>(['CONFIRMADA', 'FINALIZADA'])(
      'responde 409 si la cita está %s',
      async (estado) => {
        const { odontologa, tokenOdontologa } = await pacienteConHistorial();
        const cita = await crearCita(prisma, {
          dentistId: odontologa.dentist!.id,
          horaInicio: new Date('2026-11-12T13:00:00.000Z'),
          horaFin: new Date('2026-11-12T13:30:00.000Z'),
          estado,
        });

        const res = await guardar(cita.id, tokenOdontologa, { hallazgos: HALLAZGOS }).expect(409);

        expect(res.body.error).toBe('ODONTOGRAMA_FUERA_DE_ATENCION');
        expect(await prisma.odontogram.count({ where: { appointmentId: cita.id } })).toBe(0);
      },
    );

    it('rechaza hallazgos que no cumplen las reglas, sin guardar nada', async () => {
      const { actual, tokenOdontologa } = await pacienteConHistorial();

      const res = await guardar(actual.id, tokenOdontologa, {
        hallazgos: [
          { pieza: 19, tipo: 'AUSENTE' },
          { pieza: 16, tipo: 'CARIES' },
        ],
      }).expect(400);

      expect(res.body.error).toBe('ODONTOGRAMA_INVALIDO');
      expect(res.body.details.problemas).toHaveLength(2);
      expect(await prisma.odontogram.count({ where: { appointmentId: actual.id } })).toBe(0);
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
      const { actual, tokenOdontologa } = await pacienteConHistorial();

      await guardar(actual.id, tokenOdontologa, body).expect(400);
    });

    it('otro odontólogo recibe 403', async () => {
      const { actual } = await pacienteConHistorial();
      const otro = await loginComo(app, await crearOdontologo(prisma));

      await guardar(actual.id, otro, { hallazgos: HALLAZGOS }).expect(403);
    });

    it('el paciente y el ADMIN no lo editan (403)', async () => {
      const { actual, tokenPaciente } = await pacienteConHistorial();
      const tokenAdmin = await loginComo(app, await crearAdmin(prisma));

      await guardar(actual.id, tokenPaciente, { hallazgos: HALLAZGOS }).expect(403);
      await guardar(actual.id, tokenAdmin, { hallazgos: HALLAZGOS }).expect(403);
    });

    it('responde 401 sin token', async () => {
      const { actual } = await pacienteConHistorial();

      await http()
        .put(ruta(`/appointments/${actual.id}/odontogram`))
        .send({ hallazgos: [] })
        .expect(401);
    });
  });

  describe('restricciones de la base de datos', () => {
    it('rechazan una pieza fuera de la notación FDI y una superficie que no corresponde', async () => {
      const { pasada } = await pacienteConHistorial();
      const { id: odontogramId } = await prisma.odontogram.findUniqueOrThrow({
        where: { appointmentId: pasada.id },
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
      const { pasada } = await pacienteConHistorial();
      const { id: odontogramId } = await prisma.odontogram.findUniqueOrThrow({
        where: { appointmentId: pasada.id },
      });
      await prisma.odontogramFinding.create({ data: { odontogramId, pieza: 11, tipo: 'CORONA' } });

      await expect(
        prisma.odontogramFinding.create({ data: { odontogramId, pieza: 11, tipo: 'CORONA' } }),
      ).rejects.toThrow();
    });
  });
});
