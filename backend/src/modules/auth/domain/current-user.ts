import { CurrentUserData } from '../../../common/types/current-user';
import { UserRecord } from '../../users/domain/user';

// Datos del usuario autenticado, tomados de la BD (no del token): así un cambio de rol o de
// ficha se refleja de inmediato. Lo usan la estrategia JWT de HTTP y el WebSocket.
export function toCurrentUser(user: UserRecord): CurrentUserData {
  return {
    userId: user.id,
    email: user.email,
    role: user.role,
    ...(user.patient ? { patientId: user.patient.id } : {}),
    ...(user.dentist ? { dentistId: user.dentist.id } : {}),
  };
}
