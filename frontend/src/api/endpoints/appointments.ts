import { http } from '../http';
import { withQuery } from '../pagination';
import type {
  AppointmentFiltersRequest,
  AppointmentResponse,
  CreateAppointmentRequest,
  AppointmentWhen,
  AppointmentStatus,
  Page,
} from '../types';

export const appointmentsApi = {
  book: (body: CreateAppointmentRequest) => http.post<AppointmentResponse>('/appointments', body),
  mine: (when: AppointmentWhen, page: number, signal?: AbortSignal) =>
    http.get<Page<AppointmentResponse>>(
      withQuery('/appointments/mine', { cuando: when, page }),
      signal,
    ),
  byId: (id: string, signal?: AbortSignal) =>
    http.get<AppointmentResponse>(`/appointments/${id}`, signal),
  reschedule: (id: string, startsAt: string) =>
    http.patch<AppointmentResponse>(`/appointments/${id}/reschedule`, { horaInicio: startsAt }),
  cancel: (id: string) => http.patch<AppointmentResponse>(`/appointments/${id}/cancel`),
  changeStatus: (id: string, status: AppointmentStatus) =>
    http.patch<AppointmentResponse>(`/appointments/${id}/status`, { estado: status }),
  registerObservation: (id: string, text: string) =>
    http.post<{ texto: string; createdAt: string }>(`/appointments/${id}/observation`, {
      texto: text,
    }),

  // Solo ADMIN
  all: (filters: AppointmentFiltersRequest = {}, signal?: AbortSignal) =>
    http.get<Page<AppointmentResponse>>(withQuery('/appointments', filters), signal),

  // Solo ODONTOLOGO
  agenda: (date?: string, signal?: AbortSignal) =>
    http.get<AppointmentResponse[]>(withQuery('/dentists/me/agenda', { fecha: date }), signal),
  // Citas de los próximos días (las de hoy están en agenda), por páginas.
  upcomingAgenda: (page: number, signal?: AbortSignal) =>
    http.get<Page<AppointmentResponse>>(
      withQuery('/dentists/me/agenda/upcoming', { page }),
      signal,
    ),
};
