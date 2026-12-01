import type { EventoCita } from '@/api/tiempo-real';
import type { Role } from '@/api/types';

export function textoDelAviso(_evento: EventoCita, _rol: Role): string {
  throw new Error('sin implementar');
}
