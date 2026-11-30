import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { PageQuery } from '../../../common/pagination/page.query';

export class AgendaQuery {
  // Aquí solo se exige un texto; que la fecha exista lo valida el dominio (FechaInvalidaError).
  @ApiPropertyOptional({ example: '2026-11-10', description: 'Hoy en la clínica, por defecto' })
  @IsOptional()
  @IsString({ message: 'fecha debe ser un texto con formato YYYY-MM-DD' })
  fecha?: string;
}

// Las próximas citas se piden por páginas, como el resto de los listados.
export class UpcomingAgendaQuery extends PageQuery {}
