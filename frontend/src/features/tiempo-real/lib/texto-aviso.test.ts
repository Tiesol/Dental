import { describe, expect, it } from 'vitest';
import type { CambioDeCita } from '@/api/tiempo-real';
import type { Role } from '@/api/types';
import { citaDePrueba } from '@/test/factories';
import { textoDelAviso } from './texto-aviso';

// 13:00 UTC es 09:00 en la clínica (America/La_Paz).
const CITA = citaDePrueba({ estado: 'CONFIRMADA' });
const aviso = (cambio: CambioDeCita) => ({ cambio, propia: false, cita: CITA });

describe('textoDelAviso', () => {
  it.each<[CambioDeCita, Role, string]>([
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
  ])('%s visto por %s', (cambio, rol, texto) => {
    expect(textoDelAviso(aviso(cambio), rol)).toBe(texto);
  });

  it('usa la misma etiqueta del estado que el resto de la interfaz', () => {
    const evento = { ...aviso('ESTADO'), cita: citaDePrueba({ estado: 'EN_ATENCION' }) };

    expect(textoDelAviso(evento, 'PACIENTE')).toContain('ahora está EN ATENCIÓN.');
  });
});
