import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsOptional, ValidateNested } from 'class-validator';
import { SURFACES, FINDING_TYPES } from '../domain/odontogram';
import type { Surface, FindingType } from '../domain/odontogram';

// 32 piezas × (5 superficies × 3 tipos + 6 de pieza completa): ningún odontograma real pasa de esto.
const MAX_FINDINGS = 32 * (5 * 3 + 6);

export class FindingDto {
  @ApiProperty({ example: 16, description: 'Pieza en notación FDI (11-18, 21-28, 31-38, 41-48)' })
  @IsInt()
  pieza: number;

  @ApiPropertyOptional({
    enum: SURFACES,
    nullable: true,
    description: 'Solo para CARIES, OBTURACION y SELLANTE',
  })
  @IsOptional()
  @IsIn(SURFACES)
  superficie?: Surface | null;

  @ApiProperty({ enum: FINDING_TYPES })
  @IsIn(FINDING_TYPES)
  tipo: FindingType;
}

// Reemplaza todos los hallazgos del odontograma de la cita. Una lista vacía es una boca sana.
export class SaveOdontogramDto {
  @ApiProperty({ type: [FindingDto] })
  @IsArray()
  @ArrayMaxSize(MAX_FINDINGS)
  @ValidateNested({ each: true })
  @Type(() => FindingDto)
  hallazgos: FindingDto[];
}
