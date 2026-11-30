import { http } from '../http';
import { LIMITE_MAXIMO, conQuery, todasLasPaginas } from '../paginas';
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
const listarAdmin = (filtros: PageRequest = {}, signal?: AbortSignal) =>
  http.get<Page<DentistAdminResponse>>(conQuery('/dentists', filtros), signal);

export const dentistsApi = {
  // Una página de quienes aceptan citas, opcionalmente solo los que realizan un servicio.
  listar: (filtros: DentistFiltersRequest = {}, signal?: AbortSignal) =>
    http.get<Page<DentistPublicResponse>>(conQuery('/dentists', filtros), signal),

  // Solo ADMIN
  listarAdmin,
  // Todos, para el filtro por odontólogo.
  todosAdmin: (signal?: AbortSignal) =>
    todasLasPaginas((page) => listarAdmin({ page, limit: LIMITE_MAXIMO }, signal)),
  obtenerAdmin: (id: string) => http.get<DentistAdminResponse>(`/dentists/${id}`),
  crear: (body: CreateDentistRequest) => http.post<DentistAdminResponse>('/dentists', body),
  actualizar: (id: string, body: UpdateDentistRequest) =>
    http.patch<DentistAdminResponse>(`/dentists/${id}`, body),
  cambiarEstado: (id: string, activo: boolean) =>
    http.patch<DentistAdminResponse>(`/dentists/${id}/estado`, { activo }),
  asignarServicios: (id: string, serviceIds: string[]) =>
    http.put<DentistAdminResponse>(`/dentists/${id}/services`, { serviceIds }),
};
