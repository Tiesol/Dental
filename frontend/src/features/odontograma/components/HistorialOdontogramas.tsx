import { useState } from 'react';
import type { OdontogramaResponse } from '@/api/types';
import { EmptyState } from '@/shared/components/EmptyState';
import { Select } from '@/shared/components/Select';
import { formatearFecha } from '@/shared/lib/dates';
import { OdontogramaGrafico } from './OdontogramaGrafico';
import { TablaHallazgos } from './TablaHallazgos';

type Props = {
  // Del más reciente al más antiguo, como lo devuelve el backend.
  historial: OdontogramaResponse[];
  // Cita abierta: su odontograma se marca en la lista.
  citaId: string;
};

// Muestra el odontograma más reciente y permite elegir uno anterior para comparar.
export function HistorialOdontogramas({ historial, citaId }: Props) {
  // La elección vale para el historial en que se hizo: si llega uno nuevo, vuelve al más reciente.
  const [eleccion, setEleccion] = useState<{ historial: OdontogramaResponse[]; id: string }>();

  if (historial.length === 0) {
    return (
      <EmptyState
        title="Aún no hay odontogramas registrados"
        description="El odontólogo lo registra durante la atención."
      />
    );
  }

  const elegido =
    (eleccion?.historial === historial && historial.find((o) => o.id === eleccion.id)) ||
    historial[0];
  const opciones = historial.map((o) => ({
    value: o.id,
    label:
      `${formatearFecha(o.fecha)} · ${o.odontologo.nombre}` +
      (o.appointmentId === citaId ? ' (esta cita)' : ''),
  }));
  const cantidad = historial.length === 1 ? '1 registrado' : `${historial.length} registrados`;

  return (
    <div className="odontograma-historial">
      <h2>Historial de odontogramas</h2>
      <Select
        label="Odontograma"
        value={elegido.id}
        options={opciones}
        onChange={(id) => setEleccion({ historial, id })}
        hint={`${cantidad}, del más reciente al más antiguo`}
      />
      <OdontogramaGrafico hallazgos={elegido.hallazgos} />
      <TablaHallazgos hallazgos={elegido.hallazgos} />
    </div>
  );
}
