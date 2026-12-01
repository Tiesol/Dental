import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { PageQuery } from '../../../common/pagination/page.query';
import type { AppointmentWhen } from '../domain/appointment';

export class ListMyAppointmentsQuery extends PageQuery {
  @ApiPropertyOptional({ enum: ['proximas', 'historial'] })
  @IsOptional()
  @IsIn(['proximas', 'historial'], { message: 'cuando debe ser proximas o historial' })
  cuando?: AppointmentWhen;
}
