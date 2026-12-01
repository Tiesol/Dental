import { Body, Controller, Get, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import type { CurrentUserData } from '../../common/types/current-user';
import { SaveOdontogramDto } from './dto/save-odontogram.dto';
import { OdontogramsService } from './odontograms.service';

@ApiTags('odontograms')
@ApiBearerAuth()
@Controller('appointments/:id')
export class OdontogramsController {
  constructor(private readonly odontogramsService: OdontogramsService) {}

  @Get('odontograms')
  @ApiOperation({
    summary:
      'Historial de odontogramas del paciente hasta esta cita, del más reciente al más antiguo ' +
      '(paciente dueño, odontólogo asignado o ADMIN)',
  })
  historial(@CurrentUser() user: CurrentUserData, @Param('id', ParseUUIDPipe) id: string) {
    return this.odontogramsService.historial(id, user);
  }

  @Put('odontogram')
  @Roles('ODONTOLOGO')
  @ApiOperation({
    summary: 'Registra o reemplaza el odontograma de la cita (odontólogo asignado, en atención)',
  })
  guardar(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaveOdontogramDto,
  ) {
    return this.odontogramsService.guardar(id, dto.hallazgos, user);
  }
}
