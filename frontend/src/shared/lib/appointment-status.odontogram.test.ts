import { describe, expect, it } from 'vitest';
import type { AppointmentStatus, Role } from '@/api/types';
import { allowedActions } from './appointment-status';

const STATUSES: AppointmentStatus[] = [
  'PENDIENTE',
  'CONFIRMADA',
  'EN_ATENCION',
  'FINALIZADA',
  'CANCELADA',
];
const ROLES: Role[] = ['PACIENTE', 'ODONTOLOGO', 'ADMIN'];

describe('allowedActions: registrar odontograma', () => {
  const cases = STATUSES.flatMap((status) => ROLES.map((role) => [status, role] as const));

  it.each(cases)('en %s para %s', (status, role) => {
    const allowed = status === 'EN_ATENCION' && role === 'ODONTOLOGO';

    expect(allowedActions(status, role).includes('registrar-odontograma')).toBe(allowed);
  });
});
