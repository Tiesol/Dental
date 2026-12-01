import { useCallback } from 'react';
import { odontogramasApi } from '@/api/endpoints/odontograms';
import type { AppointmentResponse, OdontogramaResponse, Role } from '@/api/types';
import { ErrorMessage } from '@/shared/components/ErrorMessage';
import { useCarga } from '@/shared/hooks/useCarga';
import { accionesPermitidas } from '@/shared/lib/estados-cita';
import { EditorOdontograma } from './EditorOdontograma';
import { HistorialOdontogramas } from './HistorialOdontogramas';

type Props = { cita: AppointmentResponse; rol: Role };

// Odontograma en el detalle de una cita: el odontólogo asignado lo edita durante la atención y
// todos los que ven la cita consultan el historial del paciente hasta esa cita.
export function SeccionOdontograma({ cita, rol }: Props) {
  const { id, estado: estadoCita } = cita;
  // Se vuelve a pedir cuando cambia el estado de la cita (por ejemplo, al iniciar la atención).
  const cargar = useCallback(
    (signal: AbortSignal) => {
      void estadoCita;
      return odontogramasApi.historial(id, signal);
    },
    [id, estadoCita],
  );
  const { estado, actualizar } = useCarga(cargar);
  const editable = accionesPermitidas(estadoCita, rol).includes('registrar-odontograma');

  // Sin volver a pedir el historial: el editor sigue montado y conserva su mensaje.
  const alGuardar = (guardado: OdontogramaResponse) =>
    actualizar((historial) => [
      guardado,
      ...historial.filter((o) => o.appointmentId !== guardado.appointmentId),
    ]);

  if (estado.status !== 'ok') {
    return (
      <section
        className="card"
        aria-labelledby="titulo-odontograma"
        aria-busy={estado.status === 'cargando'}
      >
        <h2 id="titulo-odontograma">Odontograma</h2>
        {estado.status === 'cargando' ? (
          <p className="muted">Cargando el odontograma…</p>
        ) : (
          <ErrorMessage>No se pudo cargar el odontograma. {estado.mensaje}</ErrorMessage>
        )}
      </section>
    );
  }

  const historial = estado.datos;
  return (
    <>
      {editable && (
        <section className="card" aria-labelledby="titulo-odontograma">
          <h2 id="titulo-odontograma">Odontograma de esta atención</h2>
          <EditorOdontograma
            key={id}
            citaId={id}
            inicial={historial[0]?.hallazgos ?? []}
            onGuardado={alGuardar}
          />
        </section>
      )}
      {(!editable || historial.length > 0) && (
        <section className="card" aria-label="Odontograma del paciente">
          <HistorialOdontogramas historial={historial} citaId={id} />
        </section>
      )}
    </>
  );
}
