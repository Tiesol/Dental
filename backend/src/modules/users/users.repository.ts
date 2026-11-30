import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { offsetOf, Page, PageRequest } from '../../common/pagination/page';
import { Role } from '../../common/types/role';
import { PrismaService } from '../../prisma/prisma.service';
import { readPage } from '../../prisma/read-page';
import { NewPatientUser, NewStaffUser, UserChanges, UserRecord } from './domain/user';
import { TerminoDeBusqueda } from './domain/user-search';

const withProfiles = { patient: true, dentist: true } satisfies Prisma.UserInclude;

type UserRow = Prisma.UserGetPayload<{ include: typeof withProfiles }>;

// Único punto de acceso a la tabla User (y sus perfiles) con Prisma.
@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByEmail(email: string): Promise<UserRecord | null> {
    const row = await this.prisma.user.findUnique({ where: { email }, include: withProfiles });
    return row ? toRecord(row) : null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    const row = await this.prisma.user.findUnique({ where: { id }, include: withProfiles });
    return row ? toRecord(row) : null;
  }

  // Cada término debe aparecer en el email, el nombre o el apellido del perfil, sin distinguir
  // mayúsculas; si incluyeAdmin, también lo cumple el ADMIN (que no tiene perfil).
  findAll(
    filters: { role?: Role; busqueda: TerminoDeBusqueda[] },
    page: PageRequest,
  ): Promise<Page<UserRecord>> {
    const contiene = (texto: string) => ({ contains: texto, mode: 'insensitive' as const });
    const where: Prisma.UserWhereInput = {
      ...(filters.role ? { role: filters.role } : {}),
      AND: filters.busqueda.map(({ texto, incluyeAdmin }) => ({
        OR: [
          { email: contiene(texto) },
          { patient: { is: { nombre: contiene(texto) } } },
          { patient: { is: { apellido: contiene(texto) } } },
          { dentist: { is: { nombre: contiene(texto) } } },
          ...(incluyeAdmin ? [{ role: 'ADMIN' as const }] : []),
        ],
      })),
    };
    return readPage(
      this.prisma,
      {
        count: this.prisma.user.count({ where }),
        rows: this.prisma.user.findMany({
          where,
          include: withProfiles,
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          skip: offsetOf(page),
          take: page.limit,
        }),
      },
      page,
      toRecord,
    );
  }

  // Crea el usuario con rol PACIENTE y su perfil Patient en una sola operación.
  async createPatient(data: NewPatientUser): Promise<UserRecord> {
    const row = await this.prisma.user.create({
      data: {
        email: data.email,
        passwordHash: data.passwordHash,
        role: 'PACIENTE',
        patient: {
          create: { nombre: data.nombre, apellido: data.apellido, telefono: data.telefono },
        },
      },
      include: withProfiles,
    });
    return toRecord(row);
  }

  // Crea un ODONTOLOGO (con su perfil Dentist y, si se indican, sus servicios) o un ADMIN (sin
  // perfil). Es una sola sentencia anidada: Prisma la ejecuta en una transacción, así que no queda
  // un odontólogo a medio crear si algo falla.
  async createStaff(data: NewStaffUser): Promise<UserRecord> {
    const row = await this.prisma.user.create({
      data: {
        email: data.email,
        passwordHash: data.passwordHash,
        role: data.role,
        ...(data.role === 'ODONTOLOGO'
          ? {
              dentist: {
                create: {
                  nombre: data.nombre,
                  especialidad: data.especialidad,
                  services: { create: (data.serviceIds ?? []).map((serviceId) => ({ serviceId })) },
                },
              },
            }
          : {}),
      },
      include: withProfiles,
    });
    return toRecord(row);
  }

  // Actualiza email y/o el perfil en una sola sentencia (Prisma la ejecuta en una transacción).
  async update(id: string, changes: UserChanges): Promise<UserRecord> {
    const row = await this.prisma.user.update({
      where: { id },
      data: {
        ...(changes.email !== undefined ? { email: changes.email } : {}),
        ...(changes.patient ? { patient: { update: changes.patient } } : {}),
        ...(changes.dentist ? { dentist: { update: changes.dentist } } : {}),
      },
      include: withProfiles,
    });
    return toRecord(row);
  }

  async setActivo(id: string, activo: boolean): Promise<UserRecord> {
    const row = await this.prisma.user.update({
      where: { id },
      data: { activo },
      include: withProfiles,
    });
    return toRecord(row);
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.prisma.user.update({ where: { id }, data: { passwordHash } });
  }
}

function toRecord(row: UserRow): UserRecord {
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.passwordHash,
    role: row.role,
    activo: row.activo,
    createdAt: row.createdAt,
    patient: row.patient
      ? {
          id: row.patient.id,
          nombre: row.patient.nombre,
          apellido: row.patient.apellido,
          telefono: row.patient.telefono,
        }
      : null,
    dentist: row.dentist
      ? {
          id: row.dentist.id,
          nombre: row.dentist.nombre,
          especialidad: row.dentist.especialidad,
          activo: row.dentist.activo,
        }
      : null,
  };
}
