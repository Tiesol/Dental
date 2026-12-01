import { useCallback } from 'react';
import { dentistsApi } from '@/api/endpoints/dentists';
import type { DentistPublicResponse } from '@/api/types';
import { Button } from '@/shared/components/Button';
import { EmptyState } from '@/shared/components/EmptyState';
import { ErrorMessage } from '@/shared/components/ErrorMessage';
import { LoadingState } from '@/shared/components/LoadingState';
import { Pagination } from '@/shared/components/Pagination';
import { usePagination } from '@/shared/hooks/usePagination';

type Props = { serviceId: string; onChoose: (dentist: DentistPublicResponse) => void };

// Solo odontólogos que aceptan citas y realizan el servicio: lo filtra el backend.
export function PasoOdontologo({ serviceId, onChoose }: Props) {
  const load = useCallback(
    (page: number, signal: AbortSignal) => dentistsApi.list({ page, serviceId }, signal),
    [serviceId],
  );
  const { state, goTo } = usePagination(load);

  return (
    <section className="card" aria-labelledby="titulo-paso-odontologo">
      <h2 id="titulo-paso-odontologo">2. Elige un odontólogo</h2>
      {state.status === 'cargando' && <LoadingState />}
      {state.status === 'error' && <ErrorMessage>{state.message}</ErrorMessage>}
      {state.status === 'ok' && state.page.total === 0 && (
        <EmptyState
          title="No hay odontólogos para este servicio"
          description="Elige otro servicio."
        />
      )}
      {state.status === 'ok' && state.page.items.length > 0 && (
        <ul className="service-list" aria-busy={state.refreshing}>
          {state.page.items.map((dentist) => (
            <li className="service" key={dentist.id}>
              <div className="service-text">
                <strong>{dentist.nombre}</strong>
                <span className="muted">{dentist.especialidad}</span>
              </div>
              <Button
                variant="secondary"
                aria-label={`Elegir ${dentist.nombre}`}
                onClick={() => onChoose(dentist)}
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
          label="Páginas de odontólogos"
        />
      )}
    </section>
  );
}
