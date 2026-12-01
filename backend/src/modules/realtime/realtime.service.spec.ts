import { AppointmentView } from '../appointments/domain/appointment';
import { SesionTiempoReal } from './domain/evento-cita';
import { RealtimeService } from './realtime.service';

const ABIERTA = 1;
const CERRADA = 3;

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
// Lo que recibe el navegador: las fechas viajan como texto ISO.
const CITA_EN_JSON = JSON.parse(JSON.stringify(CITA)) as unknown;

const ADMIN: SesionTiempoReal = { userId: 'u-admin', role: 'ADMIN' };
const DUENO: SesionTiempoReal = { userId: 'u-p1', role: 'PACIENTE', patientId: 'p1' };
const OTRO: SesionTiempoReal = { userId: 'u-p2', role: 'PACIENTE', patientId: 'p2' };

function conexion(readyState = ABIERTA) {
  return { readyState, send: jest.fn<void, [string]>() };
}
const recibidos = (c: ReturnType<typeof conexion>) =>
  c.send.mock.calls.map(([texto]) => JSON.parse(texto) as unknown);

describe('RealtimeService', () => {
  it('envía la cita solo a las conexiones que pueden verla, con propia según quién la cambió', () => {
    const service = new RealtimeService();
    const admin = conexion();
    const dueno = conexion();
    const otro = conexion();
    service.registrar(admin, ADMIN);
    service.registrar(dueno, DUENO);
    service.registrar(otro, OTRO);

    service.publicarCita(CITA, 'ESTADO', 'u-admin');

    expect(recibidos(admin)).toEqual([
      { event: 'cita.actualizada', data: { cambio: 'ESTADO', propia: true, cita: CITA_EN_JSON } },
    ]);
    expect(recibidos(dueno)).toEqual([
      { event: 'cita.actualizada', data: { cambio: 'ESTADO', propia: false, cita: CITA_EN_JSON } },
    ]);
    expect(otro.send).not.toHaveBeenCalled();
  });

  it('la misma persona con dos pestañas abiertas recibe el aviso en ambas', () => {
    const service = new RealtimeService();
    const pestana1 = conexion();
    const pestana2 = conexion();
    service.registrar(pestana1, DUENO);
    service.registrar(pestana2, DUENO);

    service.publicarCita(CITA, 'REPROGRAMACION', 'u-admin');

    expect(pestana1.send).toHaveBeenCalledTimes(1);
    expect(pestana2.send).toHaveBeenCalledTimes(1);
  });

  it('no escribe en una conexión que ya no está abierta', () => {
    const service = new RealtimeService();
    const cerrada = conexion(CERRADA);
    service.registrar(cerrada, ADMIN);

    service.publicarCita(CITA, 'ESTADO', 'u-p1');

    expect(cerrada.send).not.toHaveBeenCalled();
  });

  it('una conexión quitada deja de recibir avisos', () => {
    const service = new RealtimeService();
    const admin = conexion();
    service.registrar(admin, ADMIN);

    service.quitar(admin);
    service.publicarCita(CITA, 'ESTADO', 'u-p1');

    expect(admin.send).not.toHaveBeenCalled();
  });

  it('una conexión sin autenticar (nunca registrada) no recibe nada', () => {
    const service = new RealtimeService();
    const anonima = conexion();
    service.registrar(conexion(), ADMIN);

    service.publicarCita(CITA, 'ESTADO', 'u-p1');

    expect(anonima.send).not.toHaveBeenCalled();
  });
});
