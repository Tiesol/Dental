import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AppointmentStatus, PrismaClient } from '@prisma/client';
import type { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import request from 'supertest';
import { createTestApp } from '../helpers/app';
import { conToken, loginComo, ruta } from '../helpers/auth';
import { resetDb } from '../helpers/db';
import { crearAdmin, crearCita, crearOdontologo, crearPaciente } from '../helpers/factories';

type Mensaje = { event: string; data: Record<string, unknown> };
type CitaEnEvento = { id: string; estado: string };

const PLAZO_MS = 400;
const ESPERA_MAXIMA_MS = 4000;

// Cliente WebSocket de prueba (el global de Node): junta los mensajes y permite esperar uno.
function conectar(url: string) {
  const ws = new WebSocket(url);
  const mensajes: Mensaje[] = [];
  ws.addEventListener('message', (e) => {
    mensajes.push(JSON.parse(String(e.data)) as Mensaje);
  });
  const abierto = new Promise<void>((resolve, reject) => {
    ws.addEventListener('open', () => resolve());
    ws.addEventListener('error', () => reject(new Error('No se pudo abrir el WebSocket')));
  });
  const cierre = new Promise<{ code: number; reason: string }>((resolve) => {
    ws.addEventListener('close', (e) => resolve({ code: e.code, reason: e.reason }));
  });

  async function esperarMensaje(cumple: (m: Mensaje) => boolean): Promise<Mensaje> {
    const limite = Date.now() + ESPERA_MAXIMA_MS;
    for (;;) {
      const encontrado = mensajes.find(cumple);
      if (encontrado) return encontrado;
      if (Date.now() > limite) {
        throw new Error(`No llegó el mensaje esperado. Recibidos: ${JSON.stringify(mensajes)}`);
      }
      await new Promise((r) => setTimeout(r, 25));
    }
  }

  async function esperarCierre() {
    return Promise.race([
      cierre,
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('La conexión no se cerró')), ESPERA_MAXIMA_MS),
      ),
    ]);
  }

  async function enviar(event: string, data: unknown) {
    await abierto;
    ws.send(JSON.stringify({ event, data }));
  }

  async function autenticar(token: string) {
    await enviar('autenticar', { token });
    return esperarMensaje((m) => m.event === 'autenticado');
  }

  return { ws, mensajes, esperarMensaje, esperarCierre, enviar, autenticar };
}
type Cliente = ReturnType<typeof conectar>;

const eventosDeCita = (cliente: Cliente, citaId: string) =>
  cliente.mensajes.filter(
    (m) => m.event === 'cita.actualizada' && (m.data.cita as CitaEnEvento).id === citaId,
  );

describe('Tiempo real por WebSocket (integración)', () => {
  let app: INestApplication;
  let url: string;
  const prisma = new PrismaClient();
  const abiertos: Cliente[] = [];

  beforeAll(async () => {
    app = await createTestApp({
      ahora: new Date('2026-11-09T14:00:00.000Z'),
      plazoAutenticacionMs: PLAZO_MS,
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
    abiertos.splice(0).forEach((c) => c.ws.close());
  });

  const nuevoCliente = () => {
    const cliente = conectar(url);
    abiertos.push(cliente);
    return cliente;
  };

  // Paciente dueño, odontólogo asignado y una cita del día siguiente, más sus tokens.
  async function escenario(estado: AppointmentStatus = 'PENDIENTE') {
    const paciente = await crearPaciente(prisma);
    const odontologo = await crearOdontologo(prisma);
    const admin = await crearAdmin(prisma);
    const cita = await crearCita(prisma, {
      dentistId: odontologo.dentist!.id,
      patientId: paciente.patient!.id,
      horaInicio: new Date('2026-11-10T13:00:00.000Z'),
      horaFin: new Date('2026-11-10T13:30:00.000Z'),
      estado,
    });
    return {
      paciente,
      odontologo,
      cita,
      tokenPaciente: await loginComo(app, paciente),
      tokenOdontologo: await loginComo(app, odontologo),
      tokenAdmin: await loginComo(app, admin),
    };
  }

  const confirmar = (id: string, token: string) =>
    conToken(request(app.getHttpServer()).patch(ruta(`/appointments/${id}/status`)), token)
      .send({ estado: 'CONFIRMADA' })
      .expect(200);
  const cancelar = (id: string, token: string) =>
    conToken(request(app.getHttpServer()).patch(ruta(`/appointments/${id}/cancel`)), token).expect(
      200,
    );

  describe('autenticación de la conexión', () => {
    it('con un token válido responde "autenticado" con el rol', async () => {
      const { tokenPaciente } = await escenario();
      const cliente = nuevoCliente();

      const respuesta = await cliente.autenticar(tokenPaciente);

      expect(respuesta).toEqual({ event: 'autenticado', data: { role: 'PACIENTE' } });
    });

    it('cierra con 4001 si el token es inválido', async () => {
      const cliente = nuevoCliente();

      await cliente.enviar('autenticar', { token: 'no-es-un-token' });

      expect((await cliente.esperarCierre()).code).toBe(4001);
    });

    it('cierra con 4001 si el mensaje de autenticación no trae token', async () => {
      const cliente = nuevoCliente();

      await cliente.enviar('autenticar', {});

      expect((await cliente.esperarCierre()).code).toBe(4001);
    });

    it('cierra con 4001 si no se autentica dentro del plazo', async () => {
      const cliente = nuevoCliente();

      const cierre = await cliente.esperarCierre();

      expect(cierre.code).toBe(4001);
    });

    it('no cierra por el plazo a una conexión que ya se autenticó', async () => {
      const { tokenPaciente } = await escenario();
      const cliente = nuevoCliente();
      await cliente.autenticar(tokenPaciente);

      await new Promise((r) => setTimeout(r, PLAZO_MS * 2));

      expect(cliente.ws.readyState).toBe(WebSocket.OPEN);
    });

    it('cierra con 4001 cuando vence el token con el que se autenticó', async () => {
      const { paciente } = await escenario();
      const tokenCorto = app
        .get(JwtService)
        .sign({ sub: paciente.id, email: paciente.email, role: 'PACIENTE' }, { expiresIn: 1 });
      const cliente = nuevoCliente();
      await cliente.autenticar(tokenCorto);

      expect((await cliente.esperarCierre()).code).toBe(4001);
    });
  });

  describe('cita.actualizada', () => {
    it('al confirmar una cita avisan al paciente dueño y al odontólogo asignado, sin F5', async () => {
      const { cita, tokenPaciente, tokenOdontologo, tokenAdmin } = await escenario();
      const paciente = nuevoCliente();
      const odontologo = nuevoCliente();
      await paciente.autenticar(tokenPaciente);
      await odontologo.autenticar(tokenOdontologo);

      await confirmar(cita.id, tokenAdmin);

      for (const cliente of [paciente, odontologo]) {
        const evento = await cliente.esperarMensaje((m) => m.event === 'cita.actualizada');
        expect(evento.data).toMatchObject({
          cambio: 'ESTADO',
          propia: false,
          cita: { id: cita.id, estado: 'CONFIRMADA' },
        });
      }
    });

    it('quien hizo el cambio lo recibe marcado como propio', async () => {
      const { cita, tokenAdmin } = await escenario();
      const admin = nuevoCliente();
      await admin.autenticar(tokenAdmin);

      await confirmar(cita.id, tokenAdmin);

      const evento = await admin.esperarMensaje((m) => m.event === 'cita.actualizada');
      expect(evento.data).toMatchObject({ propia: true, cita: { id: cita.id } });
    });

    it('no avisa a otro paciente ni a otro odontólogo', async () => {
      const { cita, tokenAdmin } = await escenario();
      const otro = await escenario();
      const otroPaciente = nuevoCliente();
      const otroOdontologo = nuevoCliente();
      await otroPaciente.autenticar(otro.tokenPaciente);
      await otroOdontologo.autenticar(otro.tokenOdontologo);

      await confirmar(cita.id, tokenAdmin);
      // Un cambio en la cita propia de cada uno: cuando llega, el anterior ya se habría enviado.
      await cancelar(otro.cita.id, otro.tokenPaciente);

      await otroPaciente.esperarMensaje((m) =>
        eventosDeCita(otroPaciente, otro.cita.id).includes(m),
      );
      await otroOdontologo.esperarMensaje((m) =>
        eventosDeCita(otroOdontologo, otro.cita.id).includes(m),
      );
      expect(eventosDeCita(otroPaciente, cita.id)).toEqual([]);
      expect(eventosDeCita(otroOdontologo, cita.id)).toEqual([]);
    });

    it('una conexión sin autenticar no recibe avisos', async () => {
      const { cita, tokenAdmin, tokenPaciente } = await escenario();
      const anonimo = nuevoCliente();
      const paciente = nuevoCliente();
      await paciente.autenticar(tokenPaciente);

      await confirmar(cita.id, tokenAdmin);

      await paciente.esperarMensaje((m) => m.event === 'cita.actualizada');
      expect(anonimo.mensajes).toEqual([]);
    });

    it('la cancelación del paciente le llega al odontólogo con el estado CANCELADA', async () => {
      const { cita, tokenPaciente, tokenOdontologo } = await escenario('CONFIRMADA');
      const odontologo = nuevoCliente();
      await odontologo.autenticar(tokenOdontologo);

      await cancelar(cita.id, tokenPaciente);

      const evento = await odontologo.esperarMensaje((m) => m.event === 'cita.actualizada');
      expect(evento.data).toMatchObject({ cambio: 'ESTADO', cita: { estado: 'CANCELADA' } });
    });
  });
});
