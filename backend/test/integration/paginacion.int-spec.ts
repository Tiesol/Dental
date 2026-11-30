import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { createTestApp } from '../helpers/app';
import { conToken, loginComo, ruta } from '../helpers/auth';
import { resetDb } from '../helpers/db';
import { crearAdmin, crearOdontologo, crearPaciente, crearServicio } from '../helpers/factories';

type Pagina = { items: { nombre: string; role?: string }[] };

// Los listados se piden por páginas: ?page (desde 1) y ?limit (de 1 a 100, 10 por defecto).
// Responden { items, total, page, limit, totalPages }; el total cuenta lo que cumple los filtros.
describe('Paginación de los listados (integración)', () => {
  let app: INestApplication;
  const prisma = new PrismaClient();

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  beforeEach(() => resetDb(prisma));

  const http = () => request(app.getHttpServer());
  const tokenDeAdmin = async () => loginComo(app, await crearAdmin(prisma));
  const nombres = (body: Pagina) => body.items.map((item) => item.nombre);

  describe('GET /services', () => {
    // Doce servicios creados en desorden: "Servicio 01" a "Servicio 12".
    async function doceServicios() {
      for (const n of [7, 12, 1, 9, 3, 11, 5, 2, 10, 4, 8, 6]) {
        await crearServicio(prisma, { nombre: `Servicio ${String(n).padStart(2, '0')}` });
      }
    }

    it('sin parámetros devuelve la primera página de 10, ordenada por nombre', async () => {
      await doceServicios();
      const token = await tokenDeAdmin();

      const res = await conToken(http().get(ruta('/services')), token);

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ total: 12, page: 1, limit: 10, totalPages: 2 });
      expect(nombres(res.body)).toEqual([
        'Servicio 01',
        'Servicio 02',
        'Servicio 03',
        'Servicio 04',
        'Servicio 05',
        'Servicio 06',
        'Servicio 07',
        'Servicio 08',
        'Servicio 09',
        'Servicio 10',
      ]);
    });

    it('la última página trae solo los que quedan', async () => {
      await doceServicios();
      const token = await loginComo(app, await crearPaciente(prisma));

      const res = await conToken(http().get(ruta('/services')).query({ page: 2 }), token);

      expect(nombres(res.body)).toEqual(['Servicio 11', 'Servicio 12']);
      expect(res.body).toMatchObject({ total: 12, page: 2, totalPages: 2 });
    });

    it('el ADMIN filtra por estado y el total cuenta solo los que coinciden', async () => {
      await crearServicio(prisma, { nombre: 'Blanqueamiento' });
      await crearServicio(prisma, { nombre: 'Limpieza dental' });
      const apagado = await crearServicio(prisma, { nombre: 'Ortodoncia' });
      await prisma.service.update({ where: { id: apagado.id }, data: { activo: false } });
      const token = await tokenDeAdmin();

      const habilitados = await conToken(
        http().get(ruta('/services')).query({ activo: true }),
        token,
      );
      const deshabilitados = await conToken(
        http().get(ruta('/services')).query({ activo: false }),
        token,
      );

      expect(nombres(habilitados.body)).toEqual(['Blanqueamiento', 'Limpieza dental']);
      expect(habilitados.body.total).toBe(2);
      expect(nombres(deshabilitados.body)).toEqual(['Ortodoncia']);
      expect(deshabilitados.body.total).toBe(1);
    });

    it.each([
      ['una página cero', { page: 0 }],
      ['un limit cero', { limit: 0 }],
      ['un limit mayor que 100', { limit: 101 }],
      ['un estado que no es true ni false', { activo: 'quizas' }],
    ])('responde 400 con %s', async (_caso, query) => {
      const token = await tokenDeAdmin();

      const res = await conToken(http().get(ruta('/services')).query(query), token);

      expect(res.status).toBe(400);
    });
  });

  describe('GET /dentists', () => {
    it('pagina a los odontólogos por nombre', async () => {
      for (const nombre of ['Dra. Carla Vega', 'Dra. Andrea Soto', 'Dra. Beatriz Luna']) {
        await crearOdontologo(prisma, { nombre });
      }
      const token = await loginComo(app, await crearPaciente(prisma));

      const res = await conToken(http().get(ruta('/dentists')).query({ page: 2, limit: 2 }), token);

      expect(res.status).toBe(200);
      expect(nombres(res.body)).toEqual(['Dra. Carla Vega']);
      expect(res.body).toMatchObject({ total: 3, page: 2, limit: 2, totalPages: 2 });
    });

    it('el total del paciente no cuenta a quien no acepta citas; el del ADMIN, sí', async () => {
      await crearOdontologo(prisma, { nombre: 'Dra. Carla Vega' });
      const deshabilitado = await crearOdontologo(prisma, { nombre: 'Dra. Andrea Soto' });
      await prisma.dentist.update({
        where: { id: deshabilitado.dentist!.id },
        data: { activo: false },
      });
      const paciente = await loginComo(app, await crearPaciente(prisma));
      const admin = await tokenDeAdmin();

      const paraPaciente = await conToken(http().get(ruta('/dentists')), paciente);
      const paraAdmin = await conToken(http().get(ruta('/dentists')), admin);

      expect(nombres(paraPaciente.body)).toEqual(['Dra. Carla Vega']);
      expect(paraPaciente.body.total).toBe(1);
      expect(nombres(paraAdmin.body)).toEqual(['Dra. Andrea Soto', 'Dra. Carla Vega']);
      expect(paraAdmin.body.total).toBe(2);
    });

    it.each([
      ['una página cero', { page: 0 }],
      ['un limit mayor que 100', { limit: 101 }],
    ])('responde 400 con %s', async (_caso, query) => {
      const token = await tokenDeAdmin();

      const res = await conToken(http().get(ruta('/dentists')).query(query), token);

      expect(res.status).toBe(400);
    });
  });

  describe('GET /users', () => {
    // Fija la fecha de alta para que el orden no dependa de la velocidad de los inserts.
    const altaEl = (id: string, fecha: string) =>
      prisma.user.update({ where: { id }, data: { createdAt: new Date(fecha) } });

    it('pagina a los usuarios del alta más antigua a la más nueva', async () => {
      const admin = await crearAdmin(prisma);
      const ana = await crearPaciente(prisma, { nombre: 'Ana', apellido: 'Pérez' });
      const luis = await crearPaciente(prisma, { nombre: 'Luis', apellido: 'Mamani' });
      const eva = await crearPaciente(prisma, { nombre: 'Eva', apellido: 'Quispe' });
      await altaEl(admin.id, '2026-11-01T12:00:00.000Z');
      await altaEl(eva.id, '2026-11-02T12:00:00.000Z');
      await altaEl(ana.id, '2026-11-03T12:00:00.000Z');
      await altaEl(luis.id, '2026-11-04T12:00:00.000Z');
      const token = await loginComo(app, admin);

      const res = await conToken(http().get(ruta('/users')).query({ page: 2, limit: 2 }), token);

      expect(res.status).toBe(200);
      expect(nombres(res.body)).toEqual(['Ana Pérez', 'Luis Mamani']);
      expect(res.body).toMatchObject({ total: 4, page: 2, limit: 2, totalPages: 2 });
    });

    it('filtra por rol y el total cuenta solo ese rol', async () => {
      await crearPaciente(prisma);
      await crearPaciente(prisma);
      await crearOdontologo(prisma);
      const token = await tokenDeAdmin();

      const res = await conToken(http().get(ruta('/users')).query({ role: 'PACIENTE' }), token);

      expect(res.body.total).toBe(2);
      expect((res.body as Pagina).items.map((u) => u.role)).toEqual(['PACIENTE', 'PACIENTE']);
    });

    it('busca cada palabra en el nombre, el apellido o el email, sin distinguir mayúsculas', async () => {
      await crearPaciente(prisma, { nombre: 'Ana', apellido: 'Pérez', email: 'ana@mail.com' });
      await crearPaciente(prisma, { nombre: 'Ana', apellido: 'Rojas', email: 'rojas@mail.com' });
      await crearOdontologo(prisma, { nombre: 'Dra. Laura Pérez', email: 'laura@consultorio.bo' });
      const token = await tokenDeAdmin();
      const buscar = (q: string) => conToken(http().get(ruta('/users')).query({ q }), token);

      const nombreYApellido = await buscar('ana PÉREZ');
      const porApellido = await buscar('pérez');
      const porEmail = await buscar('CONSULTORIO');

      expect(nombres(nombreYApellido.body)).toEqual(['Ana Pérez']);
      expect(nombreYApellido.body.total).toBe(1);
      expect(nombres(porApellido.body).sort()).toEqual(['Ana Pérez', 'Dra. Laura Pérez']);
      expect(nombres(porEmail.body)).toEqual(['Dra. Laura Pérez']);
    });

    it('encuentra al ADMIN por el nombre con el que se muestra', async () => {
      await crearPaciente(prisma, { nombre: 'Ana', apellido: 'Pérez' });
      const token = await tokenDeAdmin();

      const res = await conToken(http().get(ruta('/users')).query({ q: 'administra' }), token);

      expect((res.body as Pagina).items.map((u) => u.role)).toEqual(['ADMIN']);
    });

    it('combina rol y búsqueda', async () => {
      await crearPaciente(prisma, { nombre: 'Laura', apellido: 'Vargas' });
      await crearOdontologo(prisma, { nombre: 'Dra. Laura Gómez' });
      const token = await tokenDeAdmin();

      const res = await conToken(
        http().get(ruta('/users')).query({ q: 'laura', role: 'ODONTOLOGO' }),
        token,
      );

      expect(nombres(res.body)).toEqual(['Dra. Laura Gómez']);
    });

    it.each([
      ['un rol desconocido', { role: 'JEFE' }],
      ['una búsqueda de más de 100 caracteres', { q: 'a'.repeat(101) }],
      ['una página cero', { page: 0 }],
      ['un limit mayor que 100', { limit: 101 }],
    ])('responde 400 con %s', async (_caso, query) => {
      const token = await tokenDeAdmin();

      const res = await conToken(http().get(ruta('/users')).query(query), token);

      expect(res.status).toBe(400);
    });
  });
});
