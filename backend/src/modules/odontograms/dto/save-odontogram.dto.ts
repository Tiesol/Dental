import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsOptional, ValidateNested } from 'class-validator';
import { SUPERFICIES, TIPOS_DE_HALLAZGO } from '../domain/odontogram';
import type { Superficie, TipoDeHallazgo } from '../domain/odontogram';

// 32 piezas × (5 superficies × 3 tipos + 6 de pieza completa): ningún odontograma real pasa de esto.
const MAXIMO_DE_HALLAZGOS = 32 * (5 * 3 + 6);

export class HallazgoDto {
  @ApiProperty({ example: 16, description: 'Pieza en notación FDI (11-18, 21-28, 31-38, 41-48)' })
  @IsInt()
  pieza: number;

  @ApiPropertyOptional({
    enum: SUPERFICIES,
    nullable: true,
    description: 'Solo para CARIES, OBTURACION y SELLANTE',
  })
  @IsOptional()
  @IsIn(SUPERFICIES)
  superficie?: Superficie | null;

  @ApiProperty({ enum: TIPOS_DE_HALLAZGO })
  @IsIn(TIPOS_DE_HALLAZGO)
  tipo: TipoDeHallazgo;
}

// Reemplaza todos los hallazgos del odontograma de la cita. Una lista vacía es una boca sana.
export class SaveOdontogramDto {
  @ApiProperty({ type: [HallazgoDto] })
  @IsArray()
  @ArrayMaxSize(MAXIMO_DE_HALLAZGOS)
  @ValidateNested({ each: true })
  @Type(() => HallazgoDto)
  hallazgos: HallazgoDto[];
}
