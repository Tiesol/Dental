import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { pageRequestOf } from '../../common/pagination/page.query';
import { Roles } from '../../common/decorators/roles.decorator';
import type { CurrentUserData } from '../../common/types/current-user';
import { AppointmentsService } from './appointments.service';
import { ChangeStatusDto } from './dto/change-status.dto';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { ListAppointmentsQuery } from './dto/list-appointments.query';
import { ListMyAppointmentsQuery } from './dto/list-my-appointments.query';
import { RescheduleAppointmentDto } from './dto/reschedule-appointment.dto';

@ApiTags('appointments')
@ApiBearerAuth()
@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly appointmentsService: AppointmentsService) {}

  @Post()
  @Roles('PACIENTE')
  @ApiOperation({ summary: 'Reserva una cita (solo PACIENTE)' })
  create(@CurrentUser() user: CurrentUserData, @Body() dto: CreateAppointmentDto) {
    return this.appointmentsService.reservar(dto, user.patientId!);
  }

  // Declarada antes que :id para que "mine" no se interprete como un id.
  @Get('mine')
  @Roles('PACIENTE')
  @ApiOperation({ summary: 'Mis citas por páginas: próximas, historial o todas (solo PACIENTE)' })
  findMine(@CurrentUser() user: CurrentUserData, @Query() query: ListMyAppointmentsQuery) {
    return this.appointmentsService.findMine(user.patientId!, query.cuando, pageRequestOf(query));
  }

  @Get()
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Todas las citas por páginas, con filtros (solo ADMIN)' })
  findAll(@Query() query: ListAppointmentsQuery) {
    return this.appointmentsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle de una cita (paciente dueño, odontólogo asignado o ADMIN)' })
  findOne(@CurrentUser() user: CurrentUserData, @Param('id', ParseUUIDPipe) id: string) {
    return this.appointmentsService.findOne(id, user);
  }

  @Patch(':id/reschedule')
  @Roles('PACIENTE', 'ADMIN')
  @ApiOperation({ summary: 'Reprograma una cita (paciente dueño o ADMIN)' })
  reschedule(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RescheduleAppointmentDto,
  ) {
    return this.appointmentsService.reprogramar(id, dto.horaInicio, user);
  }

  @Patch(':id/cancel')
  @Roles('PACIENTE', 'ADMIN')
  @ApiOperation({ summary: 'Cancela una cita y libera el horario (paciente dueño o ADMIN)' })
  cancel(@CurrentUser() user: CurrentUserData, @Param('id', ParseUUIDPipe) id: string) {
    return this.appointmentsService.cancelar(id, user);
  }

  @Patch(':id/status')
  @Roles('ADMIN', 'ODONTOLOGO')
  @ApiOperation({ summary: 'Cambia el estado según la transición y el rol' })
  changeStatus(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeStatusDto,
  ) {
    return this.appointmentsService.cambiarEstado(id, dto.estado, user);
  }
}
