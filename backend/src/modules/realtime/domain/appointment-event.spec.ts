import { AppointmentView } from '../../appointments/domain/appointment';
import { eventForSession, RealtimeSession } from './appointment-event';

const APPOINTMENT: AppointmentView = {
  id: 'c1',
  horaInicio: new Date('2026-11-10T13:00:00.000Z'),
  horaFin: new Date('2026-11-10T13:30:00.000Z'),
  estado: 'CONFIRMADA',
  createdAt: new Date('2026-11-01T10:00:00.000Z'),
  servicio: { id: 's1', nombre: 'Limpieza dental', duracionMin: 30 },
  odontologo: { id: 'd1', nombre: 'Dra. Laura Gómez', especialidad: 'Odontología general' },
  paciente: { id: 'p1', nombre: 'Ana', apellido: 'Pérez', telefono: null },
  observacion: null,
};

const OWNER_PATIENT: RealtimeSession = { userId: 'u-p1', role: 'PACIENTE', patientId: 'p1' };
const OTHER_PATIENT: RealtimeSession = { userId: 'u-p2', role: 'PACIENTE', patientId: 'p2' };
const ASSIGNED_DENTIST: RealtimeSession = {
  userId: 'u-d1',
  role: 'ODONTOLOGO',
  dentistId: 'd1',
};
const OTHER_DENTIST: RealtimeSession = { userId: 'u-d2', role: 'ODONTOLOGO', dentistId: 'd2' };
const ADMIN: RealtimeSession = { userId: 'u-admin', role: 'ADMIN' };

describe('eventForSession', () => {
  it.each([
    ['el paciente dueño', OWNER_PATIENT],
    ['el odontólogo asignado', ASSIGNED_DENTIST],
    ['un ADMIN', ADMIN],
  ])('%s recibe la cita actualizada', (_who, session) => {
    const event = eventForSession(session, APPOINTMENT, 'ESTADO', 'u-otro');

    expect(event).toEqual({
      event: 'cita.actualizada',
      data: { cambio: 'ESTADO', propia: false, cita: APPOINTMENT },
    });
  });

  it.each([
    ['otro paciente', OTHER_PATIENT],
    ['otro odontólogo', OTHER_DENTIST],
    [
      'un paciente sin ficha de paciente en la sesión',
      { userId: 'u-x', role: 'PACIENTE' as const },
    ],
  ])('%s no recibe nada: es la misma regla que GET /appointments/:id', (_who, session) => {
    expect(eventForSession(session, APPOINTMENT, 'ESTADO', 'u-otro')).toBeNull();
  });

  it('marca como propio el cambio que hizo la misma persona', () => {
    const event = eventForSession(OWNER_PATIENT, APPOINTMENT, 'RESERVA', 'u-p1');

    expect(event?.data.propia).toBe(true);
    expect(event?.data.cambio).toBe('RESERVA');
  });
});
