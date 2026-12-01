import { useCallback } from 'react';
import { appointmentsApi } from '@/api/endpoints/appointments';
import { useAvisosDeCitas } from '@/features/tiempo-real';
import { ErrorMessage } from '@/shared/components/ErrorMessage';
import { LoadingState } from '@/shared/components/LoadingState';
import { PageHeader } from '@/shared/components/PageHeader';
import { Paginacion } from '@/shared/components/Paginacion';
import { useCarga } from '@/shared/hooks/useCarga';
import { usePaginado } from '@/shared/hooks/usePaginado';
import { TablaAgenda } from '../components/TablaAgenda';

// Agenda del odontólogo autenticado: el backend la toma del token, nunca de un parámetro.
// "Hoy" muestra el día completo; "Próximas" empieza mañana y se recorre por páginas, así una cita
// nunca aparece en las dos tablas.
export function AgendaPage() {
  const cargarHoy = useCallback(
    (signal: AbortSignal) => appointmentsApi.agenda(undefined, signal),
    [],
  );
  const cargarProximas = useCallback(
    (page: number, signal: AbortSignal) => appointmentsApi.agendaProximas(page, signal),
    [],
  );
  const { estado: hoy, recargar: recargarHoy } = useCarga(cargarHoy);
  const { estado: proximas, irA, recargar: recargarProximas } = usePaginado(cargarProximas);
  // Reservas, cancelaciones y reprogramaciones de los pacientes aparecen sin recargar.
  useAvisosDeCitas(() => {
    recargarHoy();
    recargarProximas();
  });

  return (
    <div className="page">
      <PageHeader title="Agenda" description="Tus citas de hoy y las próximas." />

      <section className="card card-flush" aria-labelledby="titulo-agenda-hoy">
        <h2 id="titulo-agenda-hoy" className="card-title">
          Hoy
        </h2>
        {hoy.status === 'cargando' && <LoadingState />}
        {hoy.status === 'error' && <ErrorMessage>{hoy.mensaje}</ErrorMessage>}
        {hoy.status === 'ok' && <TablaAgenda citas={hoy.datos} vacio="No tienes citas para hoy" />}
      </section>

      <section className="card card-flush" aria-labelledby="titulo-agenda-proximas">
        <h2 id="titulo-agenda-proximas" className="card-title">
          Próximas
        </h2>
        {proximas.status === 'cargando' && <LoadingState />}
        {proximas.status === 'error' && <ErrorMessage>{proximas.mensaje}</ErrorMessage>}
        {proximas.status === 'ok' && (
          <div aria-busy={proximas.actualizando}>
            <TablaAgenda citas={proximas.pagina.items} vacio="No tienes citas próximas" />
          </div>
        )}
        {proximas.status === 'ok' && (
          <Paginacion
            pagina={proximas.pagina}
            onCambiar={irA}
            cargando={proximas.actualizando}
            etiqueta="Páginas de próximas"
          />
        )}
      </section>
    </div>
  );
}
