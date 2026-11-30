import { http } from '../http';
import { LIMITE_MAXIMO, conQuery, todasLasPaginas } from '../paginas';
import type {
  CreateServiceRequest,
  Page,
  ServiceFiltersRequest,
  ServiceResponse,
  UpdateServiceRequest,
} from '../types';

// Una página del catálogo. ADMIN recibe todos (y puede filtrar por activo); el resto, solo los
// habilitados.
const listar = (filtros: ServiceFiltersRequest = {}, signal?: AbortSignal) =>
  http.get<Page<ServiceResponse>>(conQuery('/services', filtros), signal);

export const servicesApi = {
  listar,
  // El catálogo completo, para selectores y casillas.
  todos: (signal?: AbortSignal) =>
    todasLasPaginas((page) => listar({ page, limit: LIMITE_MAXIMO }, signal)),
  obtener: (id: string) => http.get<ServiceResponse>(`/services/${id}`),

  // Solo ADMIN
  crear: (body: CreateServiceRequest) => http.post<ServiceResponse>('/services', body),
  actualizar: (id: string, body: UpdateServiceRequest) =>
    http.patch<ServiceResponse>(`/services/${id}`, body),
  cambiarEstado: (id: string, activo: boolean) =>
    http.patch<ServiceResponse>(`/services/${id}/estado`, { activo }),
};
