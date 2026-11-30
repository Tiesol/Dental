import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PageQuery } from '../../../common/pagination/page.query';
import { ROLES, type Role } from '../../../common/types/role';

export class ListUsersQuery extends PageQuery {
  @ApiPropertyOptional({ enum: ROLES })
  @IsOptional()
  @IsIn(ROLES, { message: 'role debe ser PACIENTE, ODONTOLOGO o ADMIN' })
  role?: Role;

  @ApiPropertyOptional({
    example: 'ana pérez',
    description: 'Cada palabra debe aparecer en el nombre, el apellido o el email',
  })
  @IsOptional()
  @IsString({ message: 'q debe ser un texto' })
  @MaxLength(100, { message: 'q admite hasta 100 caracteres' })
  q?: string;
}
