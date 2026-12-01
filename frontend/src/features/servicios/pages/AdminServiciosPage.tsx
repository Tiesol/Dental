import { useState } from 'react';
import { ActiveBadge } from '@/shared/components/ActiveBadge';
import { Button } from '@/shared/components/Button';
import { ButtonLink } from '@/shared/components/ButtonLink';
import { EmptyState } from '@/shared/components/EmptyState';
import { ErrorMessage } from '@/shared/components/ErrorMessage';
import { Icon } from '@/shared/components/Icon';
import { LoadingState } from '@/shared/components/LoadingState';
import { PageHeader } from '@/shared/components/PageHeader';
import { Pagination } from '@/shared/components/Pagination';
import { Select, type SelectOption } from '@/shared/components/Select';
import { useConfirm } from '@/shared/hooks/useConfirm';
import { formatDuration, formatPrice } from '@/shared/lib/format';
import { useServices } from '../hooks/useServices';

type Filter = 'TODOS' | 'HABILITADOS' | 'DESHABILITADOS';

const FILTER_OPTIONS: SelectOption<Filter>[] = [
  { value: 'TODOS', label: 'Todos' },
  { value: 'HABILITADOS', label: 'Habilitados' },
  { value: 'DESHABILITADOS', label: 'Deshabilitados' },
];

const ACTIVE_BY_FILTER: Record<Filter, boolean | undefined> = {
  TODOS: undefined,
  HABILITADOS: true,
  DESHABILITADOS: false,
};

// Gestión del catálogo (ADMIN): ve todos los servicios, con su estado. El filtro de estado y la
// paginación los aplica el backend.
export function AdminServiciosPage() {
  const [filter, setFilter] = useState<Filter>('TODOS');
  const { state, goTo, changeStatus } = useServices(ACTIVE_BY_FILTER[filter]);
  const { confirm, dialog } = useConfirm();
  const [processing, setProcessing] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  const visible = state.status === 'ok' ? state.page.items : [];
  const noResults = state.status === 'ok' && state.page.total === 0;
  const refreshing = state.status === 'ok' && state.refreshing;

  const toggleStatus = async (id: string, name: string, active: boolean) => {
    if (
      active &&
      !(await confirm({
        title: `¿Deshabilitar "${name}"?`,
        message: 'No se podrá reservar, pero las citas existentes se conservan.',
        confirmLabel: 'Deshabilitar',
      }))
    ) {
      return;
    }
    setActionError('');
    setProcessing(id);
    const error = await changeStatus(id, !active);
    setProcessing(null);
    if (error) setActionError(error);
  };

  return (
    <div className="page">
      <PageHeader
        title="Servicios"
        description="Tratamientos que los pacientes pueden reservar."
        actions={
          <ButtonLink to="/admin/servicios/nuevo" data-testid="btn-nuevo-servicio">
            <Icon name="plus" />
            Nuevo servicio
          </ButtonLink>
        }
      />

      <section className="card card-flush">
        <div className="filters">
          <Select
            variant="filter"
            label="Estado"
            value={filter}
            options={FILTER_OPTIONS}
            onChange={setFilter}
          />
        </div>

        {state.status === 'cargando' && <LoadingState />}
        {(state.status === 'error' || actionError) && (
          <ErrorMessage>{state.status === 'error' ? state.message : actionError}</ErrorMessage>
        )}
        {noResults && filter === 'TODOS' && (
          <EmptyState
            title="Todavía no hay servicios"
            description="Crea el primero con el botón Nuevo servicio."
          />
        )}
        {noResults && filter !== 'TODOS' && (
          <EmptyState
            title="No hay servicios que coincidan"
            description="Prueba con otro estado."
          />
        )}
        {visible.length > 0 && (
          <div className="table-scroll" aria-busy={refreshing}>
            <table>
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Duración</th>
                  <th>Precio referencial</th>
                  <th>Estado</th>
                  <th>
                    <span className="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((s) => (
                  <tr key={s.id} data-testid={`servicio-${s.id}`}>
                    <td className="cell-primary">{s.nombre}</td>
                    <td>{formatDuration(s.duracionMin)}</td>
                    <td>{formatPrice(s.precioReferencial)}</td>
                    <td>
                      <ActiveBadge active={s.activo} />
                    </td>
                    <td>
                      <div className="actions">
                        <div className="acciones-apiladas">
                          <ButtonLink variant="secondary" to={`/admin/servicios/${s.id}`}>
                            Editar
                          </ButtonLink>
                          <Button
                            variant={s.activo ? 'danger-outline' : 'secondary'}
                            loading={processing === s.id}
                            onClick={() => void toggleStatus(s.id, s.nombre, s.activo)}
                            data-testid="btn-cambiar-estado-servicio"
                          >
                            {s.activo ? 'Deshabilitar' : 'Habilitar'}
                          </Button>
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {state.status === 'ok' && (
          <Pagination page={state.page} onChange={goTo} loading={refreshing} />
        )}
      </section>
      {dialog}
    </div>
  );
}
