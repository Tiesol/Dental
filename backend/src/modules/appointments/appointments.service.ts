import { Injectable } from '@nestjs/common';
import { RecursoNoEncontradoError } from '../../common/errors/domain-error';
import { Page, PageRequest, paginate } from '../../common/pagination/page';
import { pageRequestOf } from '../../common/pagination/page.query';
import { Clock } from '../../common/time/clock';
import { CurrentUserData } from '../../common/types/current-user';
import type { Tx } from '../../prisma/prisma.service';
import { AvailabilityService } from '../availability/availability.service';
import { RealtimeService } from '../realtime/realtime.service';
import { AppointmentsRepository } from './appointments.repository';
import { AppointmentStatus, AppointmentView, CuandoCitas } from './domain/appointment';
import {
  assertCitaModificable,
  assertHorarioReservable,
  assertPuedeVerCita,
  filtrarPorCuando,
} from './domain/appointment-rules';
import { assertPuedeFinalizar, assertTransicionPermitida } from './domain/appointment-status';
import { calcularHoraFin } from './domain/end-time';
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
  async reservar(dto: CreateAppointmentDto, user: CurrentUserData): Promise<AppointmentView> {
    const patientId = user.patientId!;
    const horaInicio = new Date(dto.horaInicio);
    const cita = await this.appointments.withDentistLock(dto.dentistId, async (tx) => {
      const { duracionMin } = await this.availability.assertReservable(
        dto.dentistId,
        dto.serviceId,
        tx,
      );
      await this.assertDisponible(dto.dentistId, horaInicio, duracionMin, tx);
      return this.appointments.create(tx, {
        patientId,
        dentistId: dto.dentistId,
        serviceId: dto.serviceId,
        horaInicio,
        horaFin: calcularHoraFin(horaInicio, duracionMin),
      });
    });
    this.realtime.publicarCita(cita, 'RESERVA', user.userId);
    return cita;
  }

  // Misma transacción y mismas validaciones que reservar. Se excluye la propia cita al calcular
  // los horarios libres, para poder moverla a uno que se cruza con el suyo. Conserva estado,
  // odontólogo y servicio (D4 de PLAN.md).
  async reprogramar(
    id: string,
    nuevaHora: string,
    user: CurrentUserData,
  ): Promise<AppointmentView> {
    const horaInicio = new Date(nuevaHora);
    const movida = await this.modificar(id, user, async (cita, tx) => {
      const { duracionMin } = await this.availability.assertReservable(
        cita.odontologo.id,
        cita.servicio.id,
        tx,
      );
      await this.assertDisponible(cita.odontologo.id, horaInicio, duracionMin, tx, cita.id);
      return this.appointments.updateHorario(tx, cita.id, {
        horaInicio,
        horaFin: calcularHoraFin(horaInicio, duracionMin),
      });
    });
    this.realtime.publicarCita(movida, 'REPROGRAMACION', user.userId);
    return movida;
  }

  // El horario queda libre de inmediato: una cita CANCELADA no ocupa la agenda.
  async cancelar(id: string, user: CurrentUserData): Promise<AppointmentView> {
    const cancelada = await this.modificar(id, user, (cita, tx) =>
      this.appointments.updateEstado(tx, cita.id, 'CANCELADA'),
    );
    this.realtime.publicarCita(cancelada, 'ESTADO', user.userId);
    return cancelada;
  }

  // Primero la propiedad (403), luego la transición. El estado y la observación se releen con el
  // odontólogo bloqueado, por si otra petición los cambió mientras esta esperaba.
  async cambiarEstado(
    id: string,
    hacia: AppointmentStatus,
    user: CurrentUserData,
  ): Promise<AppointmentView> {
    const { odontologo } = await this.findOne(id, user);
    const actualizada = await this.appointments.withDentistLock(odontologo.id, async (tx) => {
      const cita = await this.getOrThrow(id, tx);
      assertTransicionPermitida(cita.estado, hacia, user.role);
      assertPuedeFinalizar(hacia, cita.observacion);
      return this.appointments.updateEstado(tx, id, hacia);
    });
    this.realtime.publicarCita(actualizada, 'ESTADO', user.userId);
    return actualizada;
  }

  // Las citas de un paciente son pocas: se filtran con la regla de dominio y luego se pagina.
  async findMine(
    patientId: string,
    cuando: CuandoCitas | undefined,
    page: PageRequest,
  ): Promise<Page<AppointmentView>> {
    const citas = await this.appointments.findByPatient(patientId);
    return paginate(filtrarPorCuando(citas, cuando, this.clock.now()), page);
  }

  async findOne(id: string, user: CurrentUserData): Promise<AppointmentView> {
    const cita = await this.getOrThrow(id);
    assertPuedeVerCita(cita, user);
    return cita;
  }

  findAll(query: ListAppointmentsQuery): Promise<Page<AppointmentView>> {
    return this.appointments.findAll(
      {
        rango: query.fecha ? this.availability.rangoDeFecha(query.fecha) : undefined,
        estado: query.estado,
        dentistId: query.dentistId,
      },
      pageRequestOf(query),
    );
  }

  // Reglas comunes a reprogramar y cancelar. El estado se relee con el odontólogo bloqueado, por
  // si otra petición cambió la cita mientras esta esperaba.
  private async modificar(
    id: string,
    user: CurrentUserData,
    cambio: (cita: AppointmentView, tx: Tx) => Promise<AppointmentView>,
  ): Promise<AppointmentView> {
    const { odontologo } = await this.findOne(id, user);
    return this.appointments.withDentistLock(odontologo.id, async (tx) => {
      const cita = await this.getOrThrow(id, tx);
      assertCitaModificable(cita.estado);
      return cambio(cita, tx);
    });
  }

  // Sin CANCELADA (D8 de PLAN.md). "Hoy" se calcula en la zona de la clínica.
  agendaDelDia(dentistId: string, fecha?: string): Promise<AppointmentView[]> {
    const dia = fecha ?? this.availability.fechaClinica(this.clock.now());
    return this.appointments.findAgenda(dentistId, this.availability.rangoDeFecha(dia));
  }

  // Desde el primer instante de mañana en la clínica: las de hoy ya salen en la agenda del día y
  // así ninguna cita aparece dos veces ni descuadra las páginas.
  proximasDelOdontologo(dentistId: string, page: PageRequest): Promise<Page<AppointmentView>> {
    const hoy = this.availability.fechaClinica(this.clock.now());
    const { fin: manana } = this.availability.rangoDeFecha(hoy);
    return this.appointments.findUpcoming(dentistId, manana, page);
  }

  private async assertDisponible(
    dentistId: string,
    horaInicio: Date,
    duracionMin: number,
    tx: Tx,
    excluirCitaId?: string,
  ): Promise<void> {
    const slots = await this.availability.slotsDelDia({
      dentistId,
      fecha: this.availability.fechaClinica(horaInicio),
      duracionMin,
      tx,
      excluirCitaId,
    });
    assertHorarioReservable(horaInicio, slots, this.clock.now());
  }

  private async getOrThrow(id: string, tx?: Tx): Promise<AppointmentView> {
    const cita = await this.appointments.findById(id, tx);
    if (!cita) {
      throw new RecursoNoEncontradoError('Cita');
    }
    return cita;
  }
}
