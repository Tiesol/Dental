import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { DEFAULT_LIMIT, MAX_LIMIT, MAX_PAGE, PageRequest } from './page';

// Parámetros comunes de los listados: ?page=1&limit=10. Los DTO de cada listado la extienden con
// sus filtros.
export class PageQuery implements PageRequest {
  @ApiPropertyOptional({ default: 1, minimum: 1, maximum: MAX_PAGE })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page debe ser un número entero' })
  @Min(1, { message: 'page debe ser al menos 1' })
  @Max(MAX_PAGE, { message: `page admite hasta ${MAX_PAGE}` })
  page: number = 1;

  @ApiPropertyOptional({ default: DEFAULT_LIMIT, minimum: 1, maximum: MAX_LIMIT })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit debe ser un número entero' })
  @Min(1, { message: 'limit debe ser al menos 1' })
  @Max(MAX_LIMIT, { message: `limit admite hasta ${MAX_LIMIT}` })
  limit: number = DEFAULT_LIMIT;
}

// Solo la página, sin los filtros del DTO que la extiende.
export function pageRequestOf({ page, limit }: PageRequest): PageRequest {
  return { page, limit };
}
