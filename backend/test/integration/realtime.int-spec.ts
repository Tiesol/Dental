import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AppointmentStatus, PrismaClient } from '@prisma/client';
import type { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import request from 'supertest';
import { createTestApp } from '../helpers/app';
import { withToken, loginAs, apiPath } from '../helpers/auth';
import { resetDb } from '../helpers/db';
import { createAdmin, createAppointment, createDentist, createPatient } from '../helpers/factories';

type Message = { event: string; data: Record<string, unknown> };
type EventAppointment = { id: string; estado: string };

const AUTH_TIMEOUT_MS = 400;
const MAX_WAIT_MS = 4000;

// Cliente WebSocket de prueba (el global de Node): junta los mensajes y permite esperar uno.
function connect(url: string) {
  const ws = new WebSocket(url);
  const messages: Message[] = [];
  ws.addEventListener('message', (e) => {
    messages.push(JSON.parse(String(e.data)) as Message);
  });
  const opened = new Promise<void>((resolve, reject) => {
    ws.addEventListener('open', () => resolve());
    ws.addEventListener('error', () => reject(new Error('No se pudo abrir el WebSocket')));
  });
  const closeEvent = new Promise<{ code: number; reason: string }>((resolve) => {
    ws.addEventListener('close', (e) => resolve({ code: e.code, reason: e.reason }));
  });

  async function waitForMessage(matches: (m: Message) => boolean): Promise<Message> {
    const limit = Date.now() + MAX_WAIT_MS;
    for (;;) {
      const found = messages.find(matches);
      if (found) return found;
      if (Date.now() > limit) {
        throw new Error(`No llegó el mensaje esperado. Recibidos: ${JSON.stringify(messages)}`);
      }
      await new Promise((r) => setTimeout(r, 25));
    }
  }

  async function waitForClose() {
    return Promise.race([
      closeEvent,
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('La conexión no se cerró')), MAX_WAIT_MS),
      ),
    ]);
  }

  async function send(event: string, data: unknown) {
    await opened;
    ws.send(JSON.stringify({ event, data }));
  }

  async function authenticate(token: string) {
    await send('autenticar', { token });
    return waitForMessage((m) => m.event === 'autenticado');
  }

  return { ws, messages, waitForMessage, waitForClose, send, authenticate };
}
type Cliente = ReturnType<typeof connect>;

const appointmentEvents = (client: Cliente, appointmentId: string) =>
  client.messages.filter(
    (m) => m.event === 'cita.actualizada' && (m.data.cita as EventAppointment).id === appointmentId,
  );

describe('Tiempo real por WebSocket (integración)', () => {
  let app: INestApplication;
  let url: string;
  const prisma = new PrismaClient();
  const openClients: Cliente[] = [];

  beforeAll(async () => {
    app = await createTestApp({
      now: new Date('2026-11-09T14:00:00.000Z'),
      authTimeoutMs: AUTH_TIMEOUT_MS,
    });
    await app.listen(0);
    const { port } = (app.getHttpServer() as Server).address() as AddressInfo;
    url = `ws://localhost:${port}/api/v1/ws`;
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  beforeEach(() => resetDb(prisma));

  afterEach(() => {
    openClients.splice(0).forEach((c) => c.ws.close());
  });

  const newClient = () => {
    const client = connect(url);
    openClients.push(client);
    return client;
  };

  // Paciente dueño, odontólogo asignado y una cita del día siguiente, más sus tokens.
  async function scenario(estado: AppointmentStatus = 'PENDIENTE') {
    const patient = await createPatient(prisma);
    const dentist = await createDentist(prisma);
    const admin = await createAdmin(prisma);
    const appointment = await createAppointment(prisma, {
      dentistId: dentist.dentist!.id,
      patientId: patient.patient!.id,
      horaInicio: new Date('2026-11-10T13:00:00.000Z'),
      horaFin: new Date('2026-11-10T13:30:00.000Z'),
      estado,
    });
    return {
      patient,
      dentist,
      appointment,
      patientToken: await loginAs(app, patient),
      dentistToken: await loginAs(app, dentist),
      adminToken: await loginAs(app, admin),
    };
  }

  const confirm = (id: string, token: string) =>
    withToken(request(app.getHttpServer()).patch(apiPath(`/appointments/${id}/status`)), token)
      .send({ estado: 'CONFIRMADA' })
      .expect(200);
  const cancel = (id: string, token: string) =>
    withToken(
      request(app.getHttpServer()).patch(apiPath(`/appointments/${id}/cancel`)),
      token,
    ).expect(200);

  describe('autenticación de la conexión', () => {
    it('con un token válido responde "autenticado" con el rol', async () => {
      const { patientToken } = await scenario();
      const client = newClient();

      const response = await client.authenticate(patientToken);

      expect(response).toEqual({ event: 'autenticado', data: { role: 'PACIENTE' } });
    });

    it('cierra con 4001 si el token es inválido', async () => {
      const client = newClient();

      await client.send('autenticar', { token: 'no-es-un-token' });

      expect((await client.waitForClose()).code).toBe(4001);
    });

    it('cierra con 4001 si el mensaje de autenticación no trae token', async () => {
      const client = newClient();

      await client.send('autenticar', {});

      expect((await client.waitForClose()).code).toBe(4001);
    });

    it('cierra con 4001 si no se autentica dentro del plazo', async () => {
      const client = newClient();

      const closeEvent = await client.waitForClose();

      expect(closeEvent.code).toBe(4001);
    });

    it('no cierra por el plazo a una conexión que ya se autenticó', async () => {
      const { patientToken } = await scenario();
      const client = newClient();
      await client.authenticate(patientToken);

      await new Promise((r) => setTimeout(r, AUTH_TIMEOUT_MS * 2));

      expect(client.ws.readyState).toBe(WebSocket.OPEN);
    });

    it('cierra con 4001 cuando vence el token con el que se autenticó', async () => {
      const { patient } = await scenario();
      const shortToken = app
        .get(JwtService)
        .sign({ sub: patient.id, email: patient.email, role: 'PACIENTE' }, { expiresIn: 1 });
      const client = newClient();
      await client.authenticate(shortToken);

      expect((await client.waitForClose()).code).toBe(4001);
    });
  });

  describe('cita.actualizada', () => {
    it('al confirmar una cita avisan al paciente dueño y al odontólogo asignado, sin F5', async () => {
      const { appointment, patientToken, dentistToken, adminToken } = await scenario();
      const patient = newClient();
      const dentist = newClient();
      await patient.authenticate(patientToken);
      await dentist.authenticate(dentistToken);

      await confirm(appointment.id, adminToken);

      for (const client of [patient, dentist]) {
        const event = await client.waitForMessage((m) => m.event === 'cita.actualizada');
        expect(event.data).toMatchObject({
          cambio: 'ESTADO',
          propia: false,
          cita: { id: appointment.id, estado: 'CONFIRMADA' },
        });
      }
    });

    it('quien hizo el cambio lo recibe marcado como propio', async () => {
      const { appointment, adminToken } = await scenario();
      const admin = newClient();
      await admin.authenticate(adminToken);

      await confirm(appointment.id, adminToken);

      const event = await admin.waitForMessage((m) => m.event === 'cita.actualizada');
      expect(event.data).toMatchObject({ propia: true, cita: { id: appointment.id } });
    });

    it('no avisa a otro paciente ni a otro odontólogo', async () => {
      const { appointment, adminToken } = await scenario();
      const other = await scenario();
      const otherPatient = newClient();
      const otherDentist = newClient();
      await otherPatient.authenticate(other.patientToken);
      await otherDentist.authenticate(other.dentistToken);

      await confirm(appointment.id, adminToken);
      // Un cambio en la cita propia de cada uno: cuando llega, el anterior ya se habría enviado.
      await cancel(other.appointment.id, other.patientToken);

      await otherPatient.waitForMessage((m) =>
        appointmentEvents(otherPatient, other.appointment.id).includes(m),
      );
      await otherDentist.waitForMessage((m) =>
        appointmentEvents(otherDentist, other.appointment.id).includes(m),
      );
      expect(appointmentEvents(otherPatient, appointment.id)).toEqual([]);
      expect(appointmentEvents(otherDentist, appointment.id)).toEqual([]);
    });

    it('una conexión sin autenticar no recibe avisos', async () => {
      const { appointment, adminToken, patientToken } = await scenario();
      const anonymous = newClient();
      const patient = newClient();
      await patient.authenticate(patientToken);

      await confirm(appointment.id, adminToken);

      await patient.waitForMessage((m) => m.event === 'cita.actualizada');
      expect(anonymous.messages).toEqual([]);
    });

    it('la cancelación del paciente le llega al odontólogo con el estado CANCELADA', async () => {
      const { appointment, patientToken, dentistToken } = await scenario('CONFIRMADA');
      const dentist = newClient();
      await dentist.authenticate(dentistToken);

      await cancel(appointment.id, patientToken);

      const event = await dentist.waitForMessage((m) => m.event === 'cita.actualizada');
      expect(event.data).toMatchObject({ cambio: 'ESTADO', cita: { estado: 'CANCELADA' } });
    });
  });
});
