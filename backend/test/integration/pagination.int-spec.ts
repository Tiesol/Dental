import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { createTestApp } from '../helpers/app';
import { withToken, loginAs, apiPath } from '../helpers/auth';
import { resetDb } from '../helpers/db';
import { createAdmin, createDentist, createPatient, createService } from '../helpers/factories';

type PageBody = { items: { nombre: string; role?: string }[] };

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
  const adminTokenFor = async () => loginAs(app, await createAdmin(prisma));
  const names = (body: PageBody) => body.items.map((item) => item.nombre);

  describe('GET /services', () => {
    // Doce servicios creados en desorden: "Servicio 01" a "Servicio 12".
    async function twelveServices() {
      for (const n of [7, 12, 1, 9, 3, 11, 5, 2, 10, 4, 8, 6]) {
        await createService(prisma, { nombre: `Servicio ${String(n).padStart(2, '0')}` });
      }
    }

    it('sin parámetros devuelve la primera página de 10, ordenada por nombre', async () => {
      await twelveServices();
      const token = await adminTokenFor();

      const res = await withToken(http().get(apiPath('/services')), token);

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ total: 12, page: 1, limit: 10, totalPages: 2 });
      expect(names(res.body)).toEqual([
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
      await twelveServices();
      const token = await loginAs(app, await createPatient(prisma));

      const res = await withToken(http().get(apiPath('/services')).query({ page: 2 }), token);

      expect(names(res.body)).toEqual(['Servicio 11', 'Servicio 12']);
      expect(res.body).toMatchObject({ total: 12, page: 2, totalPages: 2 });
    });

    it('el ADMIN filtra por estado y el total cuenta solo los que coinciden', async () => {
      await createService(prisma, { nombre: 'Blanqueamiento' });
      await createService(prisma, { nombre: 'Limpieza dental' });
      const closedClient = await createService(prisma, { nombre: 'Ortodoncia' });
      await prisma.service.update({ where: { id: closedClient.id }, data: { activo: false } });
      const token = await adminTokenFor();

      const enabledOnes = await withToken(
        http().get(apiPath('/services')).query({ activo: true }),
        token,
      );
      const disabledOnes = await withToken(
        http().get(apiPath('/services')).query({ activo: false }),
        token,
      );

      expect(names(enabledOnes.body)).toEqual(['Blanqueamiento', 'Limpieza dental']);
      expect(enabledOnes.body.total).toBe(2);
      expect(names(disabledOnes.body)).toEqual(['Ortodoncia']);
      expect(disabledOnes.body.total).toBe(1);
    });

    it.each([
      ['una página cero', { page: 0 }],
      ['un limit cero', { limit: 0 }],
      ['un limit mayor que 100', { limit: 101 }],
      ['un estado que no es true ni false', { activo: 'quizas' }],
    ])('responde 400 con %s', async (_caso, query) => {
      const token = await adminTokenFor();

      const res = await withToken(http().get(apiPath('/services')).query(query), token);

      expect(res.status).toBe(400);
    });
  });

  describe('GET /dentists', () => {
    it('pagina a los odontólogos por nombre', async () => {
      for (const nombre of ['Dra. Carla Vega', 'Dra. Andrea Soto', 'Dra. Beatriz Luna']) {
        await createDentist(prisma, { nombre });
      }
      const token = await loginAs(app, await createPatient(prisma));

      const res = await withToken(
        http().get(apiPath('/dentists')).query({ page: 2, limit: 2 }),
        token,
      );

      expect(res.status).toBe(200);
      expect(names(res.body)).toEqual(['Dra. Carla Vega']);
      expect(res.body).toMatchObject({ total: 3, page: 2, limit: 2, totalPages: 2 });
    });

    it('el total del paciente no cuenta a quien no acepta citas; el del ADMIN, sí', async () => {
      await createDentist(prisma, { nombre: 'Dra. Carla Vega' });
      const disabled = await createDentist(prisma, { nombre: 'Dra. Andrea Soto' });
      await prisma.dentist.update({
        where: { id: disabled.dentist!.id },
        data: { activo: false },
      });
      const patient = await loginAs(app, await createPatient(prisma));
      const admin = await adminTokenFor();

      const forPatient = await withToken(http().get(apiPath('/dentists')), patient);
      const forAdmin = await withToken(http().get(apiPath('/dentists')), admin);

      expect(names(forPatient.body)).toEqual(['Dra. Carla Vega']);
      expect(forPatient.body.total).toBe(1);
      expect(names(forAdmin.body)).toEqual(['Dra. Andrea Soto', 'Dra. Carla Vega']);
      expect(forAdmin.body.total).toBe(2);
    });

    it.each([
      ['una página cero', { page: 0 }],
      ['un limit mayor que 100', { limit: 101 }],
    ])('responde 400 con %s', async (_caso, query) => {
      const token = await adminTokenFor();

      const res = await withToken(http().get(apiPath('/dentists')).query(query), token);

      expect(res.status).toBe(400);
    });
  });

  describe('GET /users', () => {
    // Fija la fecha de alta para que el orden no dependa de la velocidad de los inserts.
    const createdOn = (id: string, fecha: string) =>
      prisma.user.update({ where: { id }, data: { createdAt: new Date(fecha) } });

    it('pagina a los usuarios del alta más antigua a la más nueva', async () => {
      const admin = await createAdmin(prisma);
      const ana = await createPatient(prisma, { nombre: 'Ana', apellido: 'Pérez' });
      const luis = await createPatient(prisma, { nombre: 'Luis', apellido: 'Mamani' });
      const eva = await createPatient(prisma, { nombre: 'Eva', apellido: 'Quispe' });
      await createdOn(admin.id, '2026-11-01T12:00:00.000Z');
      await createdOn(eva.id, '2026-11-02T12:00:00.000Z');
      await createdOn(ana.id, '2026-11-03T12:00:00.000Z');
      await createdOn(luis.id, '2026-11-04T12:00:00.000Z');
      const token = await loginAs(app, admin);

      const res = await withToken(
        http().get(apiPath('/users')).query({ page: 2, limit: 2 }),
        token,
      );

      expect(res.status).toBe(200);
      expect(names(res.body)).toEqual(['Ana Pérez', 'Luis Mamani']);
      expect(res.body).toMatchObject({ total: 4, page: 2, limit: 2, totalPages: 2 });
    });

    it('filtra por rol y el total cuenta solo ese rol', async () => {
      await createPatient(prisma);
      await createPatient(prisma);
      await createDentist(prisma);
      const token = await adminTokenFor();

      const res = await withToken(http().get(apiPath('/users')).query({ role: 'PACIENTE' }), token);

      expect(res.body.total).toBe(2);
      expect((res.body as PageBody).items.map((u) => u.role)).toEqual(['PACIENTE', 'PACIENTE']);
    });

    it('busca cada palabra en el nombre, el apellido o el email, sin distinguir mayúsculas', async () => {
      await createPatient(prisma, { nombre: 'Ana', apellido: 'Pérez', email: 'ana@mail.com' });
      await createPatient(prisma, { nombre: 'Ana', apellido: 'Rojas', email: 'rojas@mail.com' });
      await createDentist(prisma, { nombre: 'Dra. Laura Pérez', email: 'laura@consultorio.bo' });
      const token = await adminTokenFor();
      const search = (q: string) => withToken(http().get(apiPath('/users')).query({ q }), token);

      const fullName = await search('ana PÉREZ');
      const byLastName = await search('pérez');
      const byEmail = await search('CONSULTORIO');

      expect(names(fullName.body)).toEqual(['Ana Pérez']);
      expect(fullName.body.total).toBe(1);
      expect(names(byLastName.body).sort()).toEqual(['Ana Pérez', 'Dra. Laura Pérez']);
      expect(names(byEmail.body)).toEqual(['Dra. Laura Pérez']);
    });

    it('encuentra al ADMIN por el nombre con el que se muestra', async () => {
      await createPatient(prisma, { nombre: 'Ana', apellido: 'Pérez' });
      const token = await adminTokenFor();

      const res = await withToken(http().get(apiPath('/users')).query({ q: 'administra' }), token);

      expect((res.body as PageBody).items.map((u) => u.role)).toEqual(['ADMIN']);
    });

    it('combina rol y búsqueda', async () => {
      await createPatient(prisma, { nombre: 'Laura', apellido: 'Vargas' });
      await createDentist(prisma, { nombre: 'Dra. Laura Gómez' });
      const token = await adminTokenFor();

      const res = await withToken(
        http().get(apiPath('/users')).query({ q: 'laura', role: 'ODONTOLOGO' }),
        token,
      );

      expect(names(res.body)).toEqual(['Dra. Laura Gómez']);
    });

    it.each([
      ['un rol desconocido', { role: 'JEFE' }],
      ['una búsqueda de más de 100 caracteres', { q: 'a'.repeat(101) }],
      ['una página cero', { page: 0 }],
      ['un limit mayor que 100', { limit: 101 }],
    ])('responde 400 con %s', async (_caso, query) => {
      const token = await adminTokenFor();

      const res = await withToken(http().get(apiPath('/users')).query(query), token);

      expect(res.status).toBe(400);
    });
  });
});
