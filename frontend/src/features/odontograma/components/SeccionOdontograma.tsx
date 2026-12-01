import { useCallback } from 'react';
import { odontogramsApi } from '@/api/endpoints/odontograms';
import type { AppointmentResponse, OdontogramResponse, Role } from '@/api/types';
import { ErrorMessage } from '@/shared/components/ErrorMessage';
import { useLoader } from '@/shared/hooks/useLoader';
import { allowedActions } from '@/shared/lib/appointment-status';
import { EditorOdontograma } from './EditorOdontograma';
import { HistorialOdontogramas } from './HistorialOdontogramas';

type Props = { appointment: AppointmentResponse; role: Role };

// Odontograma en el detalle de una cita: el odontólogo asignado lo edita durante la atención y
// todos los que ven la cita consultan el historial del paciente hasta esa cita.
export function SeccionOdontograma({ appointment, role }: Props) {
  const { id, estado: status } = appointment;
  // Se vuelve a pedir cuando cambia el estado de la cita (por ejemplo, al iniciar la atención).
  const load = useCallback(
    (signal: AbortSignal) => {
      void status;
      return odontogramsApi.history(id, signal);
    },
    [id, status],
  );
  const { state, update } = useLoader(load);
  const editable = allowedActions(status, role).includes('registrar-odontograma');

  // Sin volver a pedir el historial: el editor sigue montado y conserva su mensaje.
  const onSaved = (saved: OdontogramResponse) =>
    update((history) => [saved, ...history.filter((o) => o.appointmentId !== saved.appointmentId)]);

  if (state.status !== 'ok') {
    return (
      <section
        className="card"
        aria-labelledby="titulo-odontograma"
        aria-busy={state.status === 'cargando'}
      >
        <h2 id="titulo-odontograma">Odontograma</h2>
        {state.status === 'cargando' ? (
          <p className="muted">Cargando el odontograma…</p>
        ) : (
          <ErrorMessage>No se pudo cargar el odontograma. {state.message}</ErrorMessage>
        )}
      </section>
    );
  }

  const history = state.data;
  return (
    <>
      {editable && (
        <section className="card" aria-labelledby="titulo-odontograma">
          <h2 id="titulo-odontograma">Odontograma de esta atención</h2>
          <EditorOdontograma
            key={id}
            appointmentId={id}
            initial={history[0]?.hallazgos ?? []}
            onSaved={onSaved}
          />
        </section>
      )}
      {(!editable || history.length > 0) && (
        <section className="card" aria-label="Odontograma del paciente">
          <HistorialOdontogramas history={history} appointmentId={id} />
        </section>
      )}
    </>
  );
}
