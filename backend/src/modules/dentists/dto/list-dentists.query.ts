import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
import { PageQuery } from '../../../common/pagination/page.query';

export class ListDentistsQuery extends PageQuery {
  @ApiPropertyOptional({ description: 'Solo odontólogos que realizan este servicio' })
  @IsOptional()
  @IsUUID('all', { message: 'serviceId debe ser un id válido' })
  serviceId?: string;
}
