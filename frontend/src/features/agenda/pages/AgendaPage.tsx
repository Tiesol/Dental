import { useCallback } from 'react';
import { appointmentsApi } from '@/api/endpoints/appointments';
import { useAppointmentNotices } from '@/features/tiempo-real';
import { ErrorMessage } from '@/shared/components/ErrorMessage';
import { LoadingState } from '@/shared/components/LoadingState';
import { PageHeader } from '@/shared/components/PageHeader';
import { Pagination } from '@/shared/components/Pagination';
import { useLoader } from '@/shared/hooks/useLoader';
import { usePagination } from '@/shared/hooks/usePagination';
import { TablaAgenda } from '../components/TablaAgenda';

// Agenda del odontólogo autenticado: el backend la toma del token, nunca de un parámetro.
// "Hoy" muestra el día completo; "Próximas" empieza mañana y se recorre por páginas, así una cita
// nunca aparece en las dos tablas.
export function AgendaPage() {
  const loadToday = useCallback(
    (signal: AbortSignal) => appointmentsApi.agenda(undefined, signal),
    [],
  );
  const loadUpcoming = useCallback(
    (page: number, signal: AbortSignal) => appointmentsApi.upcomingAgenda(page, signal),
    [],
  );
  const { state: today, reload: reloadToday } = useLoader(loadToday);
  const { state: upcoming, goTo, reload: reloadUpcoming } = usePagination(loadUpcoming);
  // Reservas, cancelaciones y reprogramaciones de los pacientes aparecen sin recargar.
  useAppointmentNotices(() => {
    reloadToday();
    reloadUpcoming();
  });

  // "Próximas" también trae las de más tarde hoy; aquí solo se listan una vez, en "Hoy".
  const todayIds = new Set(
    today.status === 'ok' ? today.data.map((appointment) => appointment.id) : [],
  );

  return (
    <div className="page">
      <PageHeader title="Agenda" description="Tus citas de hoy y las próximas." />

      <section className="card card-flush" aria-labelledby="titulo-agenda-hoy">
        <h2 id="titulo-agenda-hoy" className="card-title">
          Hoy
        </h2>
        {today.status === 'cargando' && <LoadingState />}
        {today.status === 'error' && <ErrorMessage>{today.message}</ErrorMessage>}
        {today.status === 'ok' && (
          <TablaAgenda appointments={today.data} emptyText="No tienes citas para hoy" />
        )}
      </section>

      <section className="card card-flush" aria-labelledby="titulo-agenda-proximas">
        <h2 id="titulo-agenda-proximas" className="card-title">
          Próximas
        </h2>
        {upcoming.status === 'cargando' && <LoadingState />}
        {upcoming.status === 'error' && <ErrorMessage>{upcoming.message}</ErrorMessage>}
        {upcoming.status === 'ok' && (
          <div aria-busy={upcoming.refreshing}>
            <TablaAgenda
              appointments={upcoming.page.items.filter(
                (appointment) => !todayIds.has(appointment.id),
              )}
              emptyText="No tienes citas próximas"
            />
          </div>
        )}
        {upcoming.status === 'ok' && (
          <Pagination
            page={upcoming.page}
            onChange={goTo}
            loading={upcoming.refreshing}
            label="Páginas de próximas"
          />
        )}
      </section>
    </div>
  );
}
