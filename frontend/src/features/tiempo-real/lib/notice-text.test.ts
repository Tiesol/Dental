import { describe, expect, it } from 'vitest';
import type { AppointmentChange } from '@/api/realtime';
import type { Role } from '@/api/types';
import { testAppointment } from '@/test/factories';
import { noticeText } from './notice-text';

// 13:00 UTC es 09:00 en la clínica (America/La_Paz).
const CITA = testAppointment({ estado: 'CONFIRMADA' });
const notice = (cambio: AppointmentChange) => ({ cambio, propia: false, cita: CITA });

describe('textoDelAviso', () => {
  it.each<[AppointmentChange, Role, string]>([
    [
      'ESTADO',
      'PACIENTE',
      'Tu cita de Limpieza dental del martes, 10 de noviembre de 2026, 09:00 ahora está CONFIRMADA.',
    ],
    [
      'ESTADO',
      'ODONTOLOGO',
      'La cita de Ana Pérez (Limpieza dental) del martes, 10 de noviembre de 2026, 09:00 ahora está CONFIRMADA.',
    ],
    [
      'RESERVA',
      'ADMIN',
      'Nueva cita: Ana Pérez reservó Limpieza dental para el martes, 10 de noviembre de 2026, 09:00.',
    ],
    [
      'RESERVA',
      'PACIENTE',
      'Tu cita de Limpieza dental quedó reservada para el martes, 10 de noviembre de 2026, 09:00.',
    ],
    [
      'REPROGRAMACION',
      'ODONTOLOGO',
      'La cita de Ana Pérez (Limpieza dental) se movió al martes, 10 de noviembre de 2026, 09:00.',
    ],
    [
      'REPROGRAMACION',
      'PACIENTE',
      'Tu cita de Limpieza dental se movió al martes, 10 de noviembre de 2026, 09:00.',
    ],
    [
      'OBSERVACION',
      'PACIENTE',
      'Se registró la observación de tu cita de Limpieza dental del martes, 10 de noviembre de 2026, 09:00.',
    ],
  ])('%s visto por %s', (cambio, role, text) => {
    expect(noticeText(notice(cambio), role)).toBe(text);
  });

  it('usa la misma etiqueta del estado que el resto de la interfaz', () => {
    const event = { ...notice('ESTADO'), cita: testAppointment({ estado: 'EN_ATENCION' }) };

    expect(noticeText(event, 'PACIENTE')).toContain('ahora está EN ATENCIÓN.');
  });
});
