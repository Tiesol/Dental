import { http } from '../http';
import { conQuery } from '../paginas';
import type {
  AppointmentFiltersRequest,
  AppointmentResponse,
  CreateAppointmentRequest,
  CuandoCitas,
  EstadoCita,
  Page,
} from '../types';

export const appointmentsApi = {
  reservar: (body: CreateAppointmentRequest) =>
    http.post<AppointmentResponse>('/appointments', body),
  mias: (cuando: CuandoCitas, page: number, signal?: AbortSignal) =>
    http.get<Page<AppointmentResponse>>(conQuery('/appointments/mine', { cuando, page }), signal),
  porId: (id: string, signal?: AbortSignal) =>
    http.get<AppointmentResponse>(`/appointments/${id}`, signal),
  reprogramar: (id: string, horaInicio: string) =>
    http.patch<AppointmentResponse>(`/appointments/${id}/reschedule`, { horaInicio }),
  cancelar: (id: string) => http.patch<AppointmentResponse>(`/appointments/${id}/cancel`),
  cambiarEstado: (id: string, estado: EstadoCita) =>
    http.patch<AppointmentResponse>(`/appointments/${id}/status`, { estado }),
  registrarObservacion: (id: string, texto: string) =>
    http.post<{ texto: string; createdAt: string }>(`/appointments/${id}/observation`, { texto }),

  // Solo ADMIN
  todas: (filtros: AppointmentFiltersRequest = {}, signal?: AbortSignal) =>
    http.get<Page<AppointmentResponse>>(conQuery('/appointments', filtros), signal),

  // Solo ODONTOLOGO
  agenda: (fecha?: string, signal?: AbortSignal) =>
    http.get<AppointmentResponse[]>(conQuery('/dentists/me/agenda', { fecha }), signal),
  // Citas de los próximos días (las de hoy están en agenda), por páginas.
  agendaProximas: (page: number, signal?: AbortSignal) =>
    http.get<Page<AppointmentResponse>>(conQuery('/dentists/me/agenda/upcoming', { page }), signal),
};
