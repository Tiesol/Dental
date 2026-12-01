import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';
import { PageQuery } from '../../../common/pagination/page.query';

// En la query string llegan los textos "true" y "false"; cualquier otro valor pasa tal cual y lo
// rechaza @IsBoolean.
const toBoolean = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value;

export class ListServicesQuery extends PageQuery {
  @ApiPropertyOptional({
    description: 'true: solo habilitados; false: solo deshabilitados (quien no es ADMIN no los ve)',
  })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean({ message: 'activo debe ser true o false' })
  activo?: boolean;
}
