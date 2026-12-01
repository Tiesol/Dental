import { http } from '../http';
import { MAX_LIMIT, fetchAllPages, withQuery } from '../pagination';
import type {
  CreateServiceRequest,
  Page,
  ServiceFiltersRequest,
  ServiceResponse,
  UpdateServiceRequest,
} from '../types';

// Una página del catálogo. ADMIN recibe todos (y puede filtrar por activo); el resto, solo los
// habilitados.
const list = (filters: ServiceFiltersRequest = {}, signal?: AbortSignal) =>
  http.get<Page<ServiceResponse>>(withQuery('/services', filters), signal);

export const servicesApi = {
  list,
  // El catálogo completo, para selectores y casillas.
  all: (signal?: AbortSignal) => fetchAllPages((page) => list({ page, limit: MAX_LIMIT }, signal)),
  get: (id: string) => http.get<ServiceResponse>(`/services/${id}`),

  // Solo ADMIN
  create: (body: CreateServiceRequest) => http.post<ServiceResponse>('/services', body),
  update: (id: string, body: UpdateServiceRequest) =>
    http.patch<ServiceResponse>(`/services/${id}`, body),
  changeStatus: (id: string, active: boolean) =>
    http.patch<ServiceResponse>(`/services/${id}/estado`, { activo: active }),
};
