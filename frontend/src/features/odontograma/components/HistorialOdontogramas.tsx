import { useState } from 'react';
import type { OdontogramResponse } from '@/api/types';
import { EmptyState } from '@/shared/components/EmptyState';
import { Select } from '@/shared/components/Select';
import { formatDate } from '@/shared/lib/dates';
import { OdontogramaGrafico } from './OdontogramaGrafico';
import { TablaHallazgos } from './TablaHallazgos';

type Props = {
  // Del más reciente al más antiguo, como lo devuelve el backend.
  history: OdontogramResponse[];
  // Cita abierta: su odontograma se marca en la lista.
  appointmentId: string;
};

// Muestra el odontograma más reciente y permite elegir uno anterior para comparar.
export function HistorialOdontogramas({ history, appointmentId }: Props) {
  // La elección vale para el historial en que se hizo: si llega uno nuevo, vuelve al más reciente.
  const [selection, setSelection] = useState<{ history: OdontogramResponse[]; id: string }>();

  if (history.length === 0) {
    return (
      <EmptyState
        title="Aún no hay odontogramas registrados"
        description="El odontólogo lo registra durante la atención."
      />
    );
  }

  const chosen =
    (selection?.history === history && history.find((o) => o.id === selection.id)) || history[0];
  const options = history.map((o) => ({
    value: o.id,
    label:
      `${formatDate(o.fecha)} · ${o.odontologo.nombre}` +
      (o.appointmentId === appointmentId ? ' (esta cita)' : ''),
  }));
  const count = history.length === 1 ? '1 registrado' : `${history.length} registrados`;

  return (
    <div className="odontograma-historial">
      <h2>Historial de odontogramas</h2>
      <Select
        label="Odontograma"
        value={chosen.id}
        options={options}
        onChange={(id) => setSelection({ history, id })}
        hint={`${count}, del más reciente al más antiguo`}
      />
      <OdontogramaGrafico findings={chosen.hallazgos} />
      <TablaHallazgos findings={chosen.hallazgos} />
    </div>
  );
}
