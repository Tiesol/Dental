import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID } from 'class-validator';
import { PageQuery } from '../../../common/pagination/page.query';
import type { AppointmentStatus } from '../domain/appointment';

const STATUSES = ['PENDIENTE', 'CONFIRMADA', 'EN_ATENCION', 'FINALIZADA', 'CANCELADA'];

export class ListAppointmentsQuery extends PageQuery {
  // Aquí solo se exige un texto; que la fecha exista lo valida el dominio (InvalidDateError).
  @ApiPropertyOptional({ example: '2026-11-10', description: 'Día en la zona de la clínica' })
  @IsOptional()
  @IsString({ message: 'fecha debe ser un texto con formato YYYY-MM-DD' })
  fecha?: string;

  @ApiPropertyOptional({ enum: STATUSES })
  @IsOptional()
  @IsIn(STATUSES, { message: 'estado no es válido' })
  estado?: AppointmentStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('all', { message: 'dentistId debe ser un id válido' })
  dentistId?: string;
}
