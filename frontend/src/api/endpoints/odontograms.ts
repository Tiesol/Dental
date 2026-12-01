import type { Hallazgo, OdontogramaResponse } from '../types';

export const odontogramasApi = {
  historial: (_citaId: string, _signal?: AbortSignal): Promise<OdontogramaResponse[]> => {
    throw new Error('sin implementar');
  },
  guardar: (_citaId: string, _hallazgos: Hallazgo[]): Promise<OdontogramaResponse> => {
    throw new Error('sin implementar');
  },
};
