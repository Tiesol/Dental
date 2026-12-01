import { AppointmentView } from '../../appointments/domain/appointment';
import { eventoParaSesion, SesionTiempoReal } from './evento-cita';

const CITA: AppointmentView = {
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

const PACIENTE_DUENO: SesionTiempoReal = { userId: 'u-p1', role: 'PACIENTE', patientId: 'p1' };
const OTRO_PACIENTE: SesionTiempoReal = { userId: 'u-p2', role: 'PACIENTE', patientId: 'p2' };
const ODONTOLOGO_ASIGNADO: SesionTiempoReal = {
  userId: 'u-d1',
  role: 'ODONTOLOGO',
  dentistId: 'd1',
};
const OTRO_ODONTOLOGO: SesionTiempoReal = { userId: 'u-d2', role: 'ODONTOLOGO', dentistId: 'd2' };
const ADMIN: SesionTiempoReal = { userId: 'u-admin', role: 'ADMIN' };

describe('eventoParaSesion', () => {
  it.each([
    ['el paciente dueño', PACIENTE_DUENO],
    ['el odontólogo asignado', ODONTOLOGO_ASIGNADO],
    ['un ADMIN', ADMIN],
  ])('%s recibe la cita actualizada', (_quien, sesion) => {
    const evento = eventoParaSesion(sesion, CITA, 'ESTADO', 'u-otro');

    expect(evento).toEqual({
      event: 'cita.actualizada',
      data: { cambio: 'ESTADO', propia: false, cita: CITA },
    });
  });

  it.each([
    ['otro paciente', OTRO_PACIENTE],
    ['otro odontólogo', OTRO_ODONTOLOGO],
    [
      'un paciente sin ficha de paciente en la sesión',
      { userId: 'u-x', role: 'PACIENTE' as const },
    ],
  ])('%s no recibe nada: es la misma regla que GET /appointments/:id', (_quien, sesion) => {
    expect(eventoParaSesion(sesion, CITA, 'ESTADO', 'u-otro')).toBeNull();
  });

  it('marca como propio el cambio que hizo la misma persona', () => {
    const evento = eventoParaSesion(PACIENTE_DUENO, CITA, 'RESERVA', 'u-p1');

    expect(evento?.data.propia).toBe(true);
    expect(evento?.data.cambio).toBe('RESERVA');
  });
});
