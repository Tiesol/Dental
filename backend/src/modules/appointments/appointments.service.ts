import { Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '../../common/errors/domain-error';
import { Page, PageRequest, paginate } from '../../common/pagination/page';
import { pageRequestOf } from '../../common/pagination/page.query';
import { Clock } from '../../common/time/clock';
import { CurrentUserData } from '../../common/types/current-user';
import type { Tx } from '../../prisma/prisma.service';
import { AvailabilityService } from '../availability/availability.service';
import { RealtimeService } from '../realtime/realtime.service';
import { AppointmentsRepository } from './appointments.repository';
import { AppointmentStatus, AppointmentView, AppointmentWhen } from './domain/appointment';
import {
  assertAppointmentModifiable,
  assertSlotBookable,
  assertCanViewAppointment,
  filterByWhen,
} from './domain/appointment-rules';
import { assertCanFinish, assertTransitionAllowed } from './domain/appointment-status';
import { calculateEndTime } from './domain/end-time';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { ListAppointmentsQuery } from './dto/list-appointments.query';

// Casos de uso de la cita. Cada cambio se avisa en tiempo real después de confirmar la
// transacción, a quien puede ver la cita.
@Injectable()
export class AppointmentsService {
  constructor(
    private readonly appointments: AppointmentsRepository,
    private readonly availability: AvailabilityService,
    private readonly clock: Clock,
    private readonly realtime: RealtimeService,
  ) {}

  // Todo dentro de la transacción con el odontólogo bloqueado: se vuelve a validar justo antes de
  // insertar, para resistir dos solicitudes casi simultáneas (PDF sección 6).
  async book(dto: CreateAppointmentDto, user: CurrentUserData): Promise<AppointmentView> {
    const startsAt = new Date(dto.horaInicio);
    const booked = await this.appointments.withDentistLock(dto.dentistId, async (tx) => {
      const { duracionMin: durationMin } = await this.availability.assertBookable(
        dto.dentistId,
        dto.serviceId,
        tx,
      );
      await this.assertAvailable(dto.dentistId, startsAt, durationMin, tx);
      return this.appointments.create(tx, {
        patientId: user.patientId!,
        dentistId: dto.dentistId,
        serviceId: dto.serviceId,
        horaInicio: startsAt,
        horaFin: calculateEndTime(startsAt, durationMin),
      });
    });
    this.realtime.publishAppointment(booked, 'RESERVA', user.userId);
    return booked;
  }

  // Misma transacción y mismas validaciones que reservar. Se excluye la propia cita al calcular
  // los horarios libres, para poder moverla a uno que se cruza con el suyo. Conserva estado,
  // odontólogo y servicio (D4 de PLAN.md).
  async reschedule(id: string, newStart: string, user: CurrentUserData): Promise<AppointmentView> {
    const startsAt = new Date(newStart);
    const moved = await this.modifyAppointment(id, user, async (appointment, tx) => {
      const { duracionMin: durationMin } = await this.availability.assertBookable(
        appointment.odontologo.id,
        appointment.servicio.id,
        tx,
      );
      await this.assertAvailable(
        appointment.odontologo.id,
        startsAt,
        durationMin,
        tx,
        appointment.id,
      );
      return this.appointments.updateTimes(tx, appointment.id, {
        horaInicio: startsAt,
        horaFin: calculateEndTime(startsAt, durationMin),
      });
    });
    this.realtime.publishAppointment(moved, 'REPROGRAMACION', user.userId);
    return moved;
  }

  // El horario queda libre de inmediato: una cita CANCELADA no ocupa la agenda.
  async cancel(id: string, user: CurrentUserData): Promise<AppointmentView> {
    const cancelled = await this.modifyAppointment(id, user, (appointment, tx) =>
      this.appointments.updateStatus(tx, appointment.id, 'CANCELADA'),
    );
    this.realtime.publishAppointment(cancelled, 'ESTADO', user.userId);
    return cancelled;
  }

  // Primero la propiedad (403), luego la transición. El estado y la observación se releen con el
  // odontólogo bloqueado, por si otra petición los cambió mientras esta esperaba.
  async changeStatus(
    id: string,
    to: AppointmentStatus,
    user: CurrentUserData,
  ): Promise<AppointmentView> {
    const { odontologo: dentist } = await this.findOne(id, user);
    const updated = await this.appointments.withDentistLock(dentist.id, async (tx) => {
      const appointment = await this.getOrThrow(id, tx);
      assertTransitionAllowed(appointment.estado, to, user.role);
      assertCanFinish(to, appointment.observacion);
      return this.appointments.updateStatus(tx, id, to);
    });
    this.realtime.publishAppointment(updated, 'ESTADO', user.userId);
    return updated;
  }

  // Las citas de un paciente son pocas: se filtran con la regla de dominio y luego se pagina.
  async findMine(
    patientId: string,
    when: AppointmentWhen | undefined,
    page: PageRequest,
  ): Promise<Page<AppointmentView>> {
    const appointments = await this.appointments.findByPatient(patientId);
    return paginate(filterByWhen(appointments, when, this.clock.now()), page);
  }

  async findOne(id: string, user: CurrentUserData): Promise<AppointmentView> {
    const appointment = await this.getOrThrow(id);
    assertCanViewAppointment(appointment, user);
    return appointment;
  }

  findAll(query: ListAppointmentsQuery): Promise<Page<AppointmentView>> {
    return this.appointments.findAll(
      {
        range: query.fecha ? this.availability.dateRange(query.fecha) : undefined,
        estado: query.estado,
        dentistId: query.dentistId,
      },
      pageRequestOf(query),
    );
  }

  // Reglas comunes a reprogramar y cancelar. El estado se relee con el odontólogo bloqueado, por
  // si otra petición cambió la cita mientras esta esperaba.
  private async modifyAppointment(
    id: string,
    user: CurrentUserData,
    change: (appointment: AppointmentView, tx: Tx) => Promise<AppointmentView>,
  ): Promise<AppointmentView> {
    const { odontologo: dentist } = await this.findOne(id, user);
    return this.appointments.withDentistLock(dentist.id, async (tx) => {
      const appointment = await this.getOrThrow(id, tx);
      assertAppointmentModifiable(appointment.estado);
      return change(appointment, tx);
    });
  }

  // Sin CANCELADA (D8 de PLAN.md). "Hoy" se calcula en la zona de la clínica.
  dayAgenda(dentistId: string, date?: string): Promise<AppointmentView[]> {
    const day = date ?? this.availability.clinicDate(this.clock.now());
    return this.appointments.findAgenda(dentistId, this.availability.dateRange(day));
  }

  // Desde el primer instante de mañana en la clínica: las de hoy ya salen en la agenda del día y
  // así ninguna cita aparece dos veces ni descuadra las páginas.
  upcomingForDentist(dentistId: string, page: PageRequest): Promise<Page<AppointmentView>> {
    const today = this.availability.clinicDate(this.clock.now());
    const { fin: tomorrow } = this.availability.dateRange(today);
    return this.appointments.findUpcoming(dentistId, tomorrow, page);
  }

  private async assertAvailable(
    dentistId: string,
    startsAt: Date,
    durationMin: number,
    tx: Tx,
    excludeAppointmentId?: string,
  ): Promise<void> {
    const slots = await this.availability.daySlots({
      dentistId,
      fecha: this.availability.clinicDate(startsAt),
      duracionMin: durationMin,
      tx,
      excludeAppointmentId,
    });
    assertSlotBookable(startsAt, slots, this.clock.now());
  }

  private async getOrThrow(id: string, tx?: Tx): Promise<AppointmentView> {
    const appointment = await this.appointments.findById(id, tx);
    if (!appointment) {
      throw new ResourceNotFoundError('Cita');
    }
    return appointment;
  }
}
