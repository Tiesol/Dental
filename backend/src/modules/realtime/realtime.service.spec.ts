import { AppointmentView } from '../appointments/domain/appointment';
import { RealtimeSession } from './domain/appointment-event';
import { RealtimeService } from './realtime.service';

const OPEN = 1;
const CLOSED = 3;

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
// Lo que recibe el navegador: las fechas viajan como texto ISO.
const APPOINTMENT_AS_JSON = JSON.parse(JSON.stringify(APPOINTMENT)) as unknown;

const ADMIN: RealtimeSession = { userId: 'u-admin', role: 'ADMIN' };
const OWNER: RealtimeSession = { userId: 'u-p1', role: 'PACIENTE', patientId: 'p1' };
const OTHER: RealtimeSession = { userId: 'u-p2', role: 'PACIENTE', patientId: 'p2' };

function connection(readyState = OPEN) {
  return { readyState, send: jest.fn<void, [string]>() };
}
const received = (c: ReturnType<typeof connection>) =>
  c.send.mock.calls.map(([text]) => JSON.parse(text) as unknown);

describe('RealtimeService', () => {
  it('envía la cita solo a las conexiones que pueden verla, con propia según quién la cambió', () => {
    const service = new RealtimeService();
    const admin = connection();
    const owner = connection();
    const other = connection();
    service.register(admin, ADMIN);
    service.register(owner, OWNER);
    service.register(other, OTHER);

    service.publishAppointment(APPOINTMENT, 'ESTADO', 'u-admin');

    expect(received(admin)).toEqual([
      {
        event: 'cita.actualizada',
        data: { cambio: 'ESTADO', propia: true, cita: APPOINTMENT_AS_JSON },
      },
    ]);
    expect(received(owner)).toEqual([
      {
        event: 'cita.actualizada',
        data: { cambio: 'ESTADO', propia: false, cita: APPOINTMENT_AS_JSON },
      },
    ]);
    expect(other.send).not.toHaveBeenCalled();
  });

  it('la misma persona con dos pestañas abiertas recibe el aviso en ambas', () => {
    const service = new RealtimeService();
    const tab1 = connection();
    const tab2 = connection();
    service.register(tab1, OWNER);
    service.register(tab2, OWNER);

    service.publishAppointment(APPOINTMENT, 'REPROGRAMACION', 'u-admin');

    expect(tab1.send).toHaveBeenCalledTimes(1);
    expect(tab2.send).toHaveBeenCalledTimes(1);
  });

  it('no escribe en una conexión que ya no está abierta', () => {
    const service = new RealtimeService();
    const closed = connection(CLOSED);
    service.register(closed, ADMIN);

    service.publishAppointment(APPOINTMENT, 'ESTADO', 'u-p1');

    expect(closed.send).not.toHaveBeenCalled();
  });

  it('una conexión quitada deja de recibir avisos', () => {
    const service = new RealtimeService();
    const admin = connection();
    service.register(admin, ADMIN);

    service.remove(admin);
    service.publishAppointment(APPOINTMENT, 'ESTADO', 'u-p1');

    expect(admin.send).not.toHaveBeenCalled();
  });

  it('una conexión sin autenticar (nunca registrada) no recibe nada', () => {
    const service = new RealtimeService();
    const anonymous = connection();
    service.register(connection(), ADMIN);

    service.publishAppointment(APPOINTMENT, 'ESTADO', 'u-p1');

    expect(anonymous.send).not.toHaveBeenCalled();
  });
});
