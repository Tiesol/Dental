import { Injectable } from '@nestjs/common';
import { Service } from '@prisma/client';
import { offsetOf, Page, PageRequest } from '../../common/pagination/page';
import { PrismaService, Tx } from '../../prisma/prisma.service';
import { readPage } from '../../prisma/read-page';
import { NewService, ServiceChanges, ServiceRecord } from './domain/service';

// Único punto de acceso a la tabla Service con Prisma.
@Injectable()
export class ServicesRepository {
  constructor(private readonly prisma: PrismaService) {}

  // activo: solo habilitados (true), solo deshabilitados (false) o todos (sin indicar).
  findAll(filters: { activo?: boolean }, page: PageRequest): Promise<Page<ServiceRecord>> {
    const where = filters.activo === undefined ? {} : { activo: filters.activo };
    return readPage(
      this.prisma,
      {
        count: this.prisma.service.count({ where }),
        rows: this.prisma.service.findMany({
          where,
          orderBy: { nombre: 'asc' },
          skip: offsetOf(page),
          take: page.limit,
        }),
      },
      page,
      toRecord,
    );
  }

  async findById(id: string, tx?: Tx): Promise<ServiceRecord | null> {
    const row = await (tx ?? this.prisma).service.findUnique({ where: { id } });
    return row ? toRecord(row) : null;
  }

  async findByIds(ids: string[]): Promise<ServiceRecord[]> {
    const rows = await this.prisma.service.findMany({ where: { id: { in: ids } } });
    return rows.map(toRecord);
  }

  // Búsqueda sin distinguir mayúsculas, para no permitir "Limpieza" y "limpieza" a la vez.
  async findByName(name: string): Promise<ServiceRecord | null> {
    const row = await this.prisma.service.findFirst({
      where: { nombre: { equals: name, mode: 'insensitive' } },
    });
    return row ? toRecord(row) : null;
  }

  async create(data: NewService): Promise<ServiceRecord> {
    return toRecord(await this.prisma.service.create({ data }));
  }

  async update(id: string, changes: ServiceChanges): Promise<ServiceRecord> {
    return toRecord(await this.prisma.service.update({ where: { id }, data: changes }));
  }

  async setActive(id: string, active: boolean): Promise<ServiceRecord> {
    return toRecord(await this.prisma.service.update({ where: { id }, data: { activo: active } }));
  }
}

function toRecord(row: Service): ServiceRecord {
  return {
    id: row.id,
    nombre: row.nombre,
    descripcion: row.descripcion,
    duracionMin: row.duracionMin,
    precioReferencial: row.precioReferencial === null ? null : row.precioReferencial.toNumber(),
    activo: row.activo,
  };
}
