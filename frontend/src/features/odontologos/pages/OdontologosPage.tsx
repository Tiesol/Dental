import { useState } from 'react';
import { Avatar } from '@/shared/components/Avatar';
import { EmptyState } from '@/shared/components/EmptyState';
import { ErrorMessage } from '@/shared/components/ErrorMessage';
import { LoadingState } from '@/shared/components/LoadingState';
import { PageHeader } from '@/shared/components/PageHeader';
import { Paginacion } from '@/shared/components/Paginacion';
import { Select } from '@/shared/components/Select';
import { formatearDuracion } from '@/shared/lib/formato';
import { useOdontologos } from '../hooks/useOdontologos';
import { useServiciosParaElegir } from '../hooks/useServiciosParaElegir';

// Vista del paciente: odontólogos que aceptan citas, por páginas y con filtro por servicio.
export function OdontologosPage() {
  const [serviceId, setServiceId] = useState('');
  const { estado, irA } = useOdontologos(serviceId || undefined);
  const { servicios } = useServiciosParaElegir();

  return (
    <div className="page">
      <PageHeader
        title="Odontólogos"
        description="Conoce a los profesionales de la clínica y los servicios que realizan."
      />
      <section className="card card-flush">
        <div className="filters">
          <Select
            variant="filter"
            label="Servicio"
            value={serviceId}
            options={[
              { value: '', label: 'Todos los servicios' },
              ...servicios.map((s) => ({ value: s.id, label: s.nombre })),
            ]}
            onChange={setServiceId}
          />
        </div>

        {estado.status === 'cargando' && <LoadingState />}
        {estado.status === 'error' && <ErrorMessage>{estado.mensaje}</ErrorMessage>}
        {estado.status === 'ok' && estado.pagina.total === 0 && (
          <EmptyState
            title={
              serviceId
                ? 'Ningún odontólogo realiza este servicio por ahora'
                : 'Por ahora no hay odontólogos disponibles'
            }
          />
        )}
        {estado.status === 'ok' && estado.pagina.items.length > 0 && (
          <ul className="service-list" aria-busy={estado.actualizando}>
            {estado.pagina.items.map((d) => (
              <li key={d.id} className="service" data-testid={`odontologo-${d.id}`}>
                <div className="cell-person">
                  <Avatar name={d.nombre} />
                  <div className="service-text">
                    <h2>{d.nombre}</h2>
                    <p className="muted">{d.especialidad}</p>
                  </div>
                </div>
                {d.servicios.length > 0 ? (
                  <ul className="chips" aria-label={`Servicios de ${d.nombre}`}>
                    {d.servicios.map((s) => (
                      <li key={s.id}>
                        {s.nombre} · {formatearDuracion(s.duracionMin)}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted">Sin servicios asignados.</p>
                )}
              </li>
            ))}
          </ul>
        )}
        {estado.status === 'ok' && (
          <Paginacion pagina={estado.pagina} onCambiar={irA} cargando={estado.actualizando} />
        )}
      </section>
    </div>
  );
}
