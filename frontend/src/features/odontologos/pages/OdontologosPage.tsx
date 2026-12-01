import { useState } from 'react';
import { Avatar } from '@/shared/components/Avatar';
import { ButtonLink } from '@/shared/components/ButtonLink';
import { EmptyState } from '@/shared/components/EmptyState';
import { ErrorMessage } from '@/shared/components/ErrorMessage';
import { LoadingState } from '@/shared/components/LoadingState';
import { PageHeader } from '@/shared/components/PageHeader';
import { Pagination } from '@/shared/components/Pagination';
import { Select } from '@/shared/components/Select';
import { formatDuration } from '@/shared/lib/format';
import { useDentists } from '../hooks/useDentists';
import { useSelectableServices } from '../hooks/useSelectableServices';

// Vista del paciente: odontólogos que aceptan citas, por páginas y con filtro por servicio.
export function OdontologosPage() {
  const [serviceId, setServiceId] = useState('');
  const { state, goTo } = useDentists(serviceId || undefined);
  const { services } = useSelectableServices();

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
              ...services.map((s) => ({ value: s.id, label: s.nombre })),
            ]}
            onChange={setServiceId}
          />
        </div>

        {state.status === 'cargando' && <LoadingState />}
        {state.status === 'error' && <ErrorMessage>{state.message}</ErrorMessage>}
        {state.status === 'ok' && state.page.total === 0 && (
          <EmptyState
            title={
              serviceId
                ? 'Ningún odontólogo realiza este servicio por ahora'
                : 'Por ahora no hay odontólogos disponibles'
            }
          />
        )}
        {state.status === 'ok' && state.page.items.length > 0 && (
          <ul className="service-list" aria-busy={state.refreshing}>
            {state.page.items.map((d) => (
              <li
                key={d.id}
                className="service service-con-accion"
                data-testid={`odontologo-${d.id}`}
              >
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
                        {s.nombre} · {formatDuration(s.duracionMin)}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted">Sin servicios asignados.</p>
                )}
                <ButtonLink
                  variant="secondary"
                  to={`/reservar?odontologo=${d.id}`}
                  aria-label={`Reservar con ${d.nombre}`}
                >
                  Reservar
                </ButtonLink>
              </li>
            ))}
          </ul>
        )}
        {state.status === 'ok' && (
          <Pagination page={state.page} onChange={goTo} loading={state.refreshing} />
        )}
      </section>
    </div>
  );
}
