import { useCallback } from 'react';
import { servicesApi } from '@/api/endpoints/services';
import type { DentistPublicResponse, Page, ServiceResponse } from '@/api/types';
import { Button } from '@/shared/components/Button';
import { EmptyState } from '@/shared/components/EmptyState';
import { ErrorMessage } from '@/shared/components/ErrorMessage';
import { LoadingState } from '@/shared/components/LoadingState';
import { Pagination } from '@/shared/components/Pagination';
import { usePagination } from '@/shared/hooks/usePagination';
import { formatDuration } from '@/shared/lib/format';

type Props = {
  // Si se llegó desde un odontólogo, solo se ofrecen los servicios que él realiza.
  dentist?: DentistPublicResponse | null;
  onChoose: (service: ServiceResponse) => void;
};

// Un odontólogo realiza pocos servicios: se cruzan con el catálogo completo y caben en una página.
function singlePage<T>(items: T[]): Page<T> {
  return { items, total: items.length, page: 1, limit: Math.max(items.length, 1), totalPages: 1 };
}

// El catálogo se recorre por páginas; si se llegó desde un odontólogo, solo sus servicios.
export function PasoServicio({ dentist, onChoose }: Props) {
  const load = useCallback(
    async (page: number, signal: AbortSignal) => {
      if (!dentist) return servicesApi.list({ page }, signal);
      const all = await servicesApi.all(signal);
      return singlePage(all.filter((s) => dentist.servicios.some((own) => own.id === s.id)));
    },
    [dentist],
  );
  const { state, goTo } = usePagination(load);
  const services = state.status === 'ok' ? state.page.items : [];

  return (
    <section className="card" aria-labelledby="titulo-paso-servicio">
      <h2 id="titulo-paso-servicio">
        {dentist ? `2. Elige un servicio de ${dentist.nombre}` : '1. Elige un servicio'}
      </h2>
      {state.status === 'cargando' && <LoadingState />}
      {state.status === 'error' && <ErrorMessage>{state.message}</ErrorMessage>}
      {state.status === 'ok' && services.length === 0 && (
        <EmptyState title="No hay servicios disponibles" />
      )}
      {state.status === 'ok' && services.length > 0 && (
        <ul className="service-list" aria-busy={state.status === 'ok' && state.refreshing}>
          {services.map((service) => (
            <li className="service" key={service.id}>
              <div className="service-text">
                <strong>{service.nombre}</strong>
                <span className="muted">
                  {service.descripcion} · {formatDuration(service.duracionMin)}
                </span>
              </div>
              <Button
                variant="secondary"
                aria-label={`Elegir ${service.nombre}`}
                onClick={() => onChoose(service)}
              >
                Elegir
              </Button>
            </li>
          ))}
        </ul>
      )}
      {state.status === 'ok' && (
        <Pagination
          page={state.page}
          onChange={goTo}
          loading={state.refreshing}
          label="Páginas de servicios"
        />
      )}
    </section>
  );
}
