import { describe, expect, it } from 'vitest';
import type { EstadoCita, Role } from '@/api/types';
import { accionesPermitidas } from './estados-cita';

const ESTADOS: EstadoCita[] = ['PENDIENTE', 'CONFIRMADA', 'EN_ATENCION', 'FINALIZADA', 'CANCELADA'];
const ROLES: Role[] = ['PACIENTE', 'ODONTOLOGO', 'ADMIN'];

describe('accionesPermitidas: registrar odontograma', () => {
  const casos = ESTADOS.flatMap((estado) => ROLES.map((rol) => [estado, rol] as const));

  it.each(casos)('en %s para %s', (estado, rol) => {
    const puede = estado === 'EN_ATENCION' && rol === 'ODONTOLOGO';

    expect(accionesPermitidas(estado, rol).includes('registrar-odontograma')).toBe(puede);
  });
});
