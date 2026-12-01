import { http } from '../http';
import { MAX_LIMIT, fetchAllPages, withQuery } from '../pagination';
import type {
  CreateDentistRequest,
  DentistAdminResponse,
  DentistFiltersRequest,
  DentistPublicResponse,
  Page,
  PageRequest,
  UpdateDentistRequest,
} from '../types';

// El mismo endpoint devuelve una vista distinta según el rol del token.
const listAdmin = (filters: PageRequest = {}, signal?: AbortSignal) =>
  http.get<Page<DentistAdminResponse>>(withQuery('/dentists', filters), signal);

export const dentistsApi = {
  // Una página de quienes aceptan citas, opcionalmente solo los que realizan un servicio.
  list: (filters: DentistFiltersRequest = {}, signal?: AbortSignal) =>
    http.get<Page<DentistPublicResponse>>(withQuery('/dentists', filters), signal),
  // Vista pública de uno; 404 si no existe o no acepta citas.
  get: (id: string, signal?: AbortSignal) =>
    http.get<DentistPublicResponse>(`/dentists/${id}`, signal),

  // Solo ADMIN
  listAdmin,
  // Todos, para el filtro por odontólogo.
  allAdmin: (signal?: AbortSignal) =>
    fetchAllPages((page) => listAdmin({ page, limit: MAX_LIMIT }, signal)),
  getAdmin: (id: string) => http.get<DentistAdminResponse>(`/dentists/${id}`),
  create: (body: CreateDentistRequest) => http.post<DentistAdminResponse>('/dentists', body),
  update: (id: string, body: UpdateDentistRequest) =>
    http.patch<DentistAdminResponse>(`/dentists/${id}`, body),
  changeStatus: (id: string, active: boolean) =>
    http.patch<DentistAdminResponse>(`/dentists/${id}/estado`, { activo: active }),
  assignServices: (id: string, serviceIds: string[]) =>
    http.put<DentistAdminResponse>(`/dentists/${id}/services`, { serviceIds }),
};
