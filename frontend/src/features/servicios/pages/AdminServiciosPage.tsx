import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ActiveBadge } from '@/shared/components/ActiveBadge';
import { Button } from '@/shared/components/Button';
import { ButtonLink } from '@/shared/components/ButtonLink';
import { EmptyState } from '@/shared/components/EmptyState';
import { ErrorMessage } from '@/shared/components/ErrorMessage';
import { Icon } from '@/shared/components/Icon';
import { LoadingState } from '@/shared/components/LoadingState';
import { PageHeader } from '@/shared/components/PageHeader';
import { Paginacion } from '@/shared/components/Paginacion';
import { Select, type SelectOption } from '@/shared/components/Select';
import { useConfirm } from '@/shared/hooks/useConfirm';
import { formatearDuracion, formatearPrecio } from '@/shared/lib/formato';
import { useServicios } from '../hooks/useServicios';

type Filtro = 'TODOS' | 'HABILITADOS' | 'DESHABILITADOS';

const OPCIONES_FILTRO: SelectOption<Filtro>[] = [
  { value: 'TODOS', label: 'Todos' },
  { value: 'HABILITADOS', label: 'Habilitados' },
  { value: 'DESHABILITADOS', label: 'Deshabilitados' },
];

const ACTIVO_SEGUN_FILTRO: Record<Filtro, boolean | undefined> = {
  TODOS: undefined,
  HABILITADOS: true,
  DESHABILITADOS: false,
};

// Gestión del catálogo (ADMIN): ve todos los servicios, con su estado. El filtro de estado y la
// paginación los aplica el backend.
export function AdminServiciosPage() {
  const [filtro, setFiltro] = useState<Filtro>('TODOS');
  const { estado, irA, cambiarEstado } = useServicios(ACTIVO_SEGUN_FILTRO[filtro]);
  const { confirm, dialog } = useConfirm();
  const [procesando, setProcesando] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState('');

  const visibles = estado.status === 'ok' ? estado.pagina.items : [];
  const sinResultados = estado.status === 'ok' && estado.pagina.total === 0;
  const actualizando = estado.status === 'ok' && estado.actualizando;

  const alternarEstado = async (id: string, nombre: string, activo: boolean) => {
    if (
      activo &&
      !(await confirm({
        title: `¿Deshabilitar "${nombre}"?`,
        message: 'No se podrá reservar, pero las citas existentes se conservan.',
        confirmLabel: 'Deshabilitar',
      }))
    ) {
      return;
    }
    setErrorAccion('');
    setProcesando(id);
    const error = await cambiarEstado(id, !activo);
    setProcesando(null);
    if (error) setErrorAccion(error);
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
            value={filtro}
            options={OPCIONES_FILTRO}
            onChange={setFiltro}
          />
        </div>

        {estado.status === 'cargando' && <LoadingState />}
        {(estado.status === 'error' || errorAccion) && (
          <ErrorMessage>{estado.status === 'error' ? estado.mensaje : errorAccion}</ErrorMessage>
        )}
        {sinResultados && filtro === 'TODOS' && (
          <EmptyState
            title="Todavía no hay servicios"
            description="Crea el primero con el botón Nuevo servicio."
          />
        )}
        {sinResultados && filtro !== 'TODOS' && (
          <EmptyState
            title="No hay servicios que coincidan"
            description="Prueba con otro estado."
          />
        )}
        {visibles.length > 0 && (
          <div className="table-scroll" aria-busy={actualizando}>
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
                {visibles.map((s) => (
                  <tr key={s.id} data-testid={`servicio-${s.id}`}>
                    <td className="cell-primary">{s.nombre}</td>
                    <td>{formatearDuracion(s.duracionMin)}</td>
                    <td>{formatearPrecio(s.precioReferencial)}</td>
                    <td>
                      <ActiveBadge active={s.activo} />
                    </td>
                    <td>
                      <div className="actions">
                        <Link to={`/admin/servicios/${s.id}`}>Editar</Link>
                        <Button
                          variant={s.activo ? 'danger-outline' : 'secondary'}
                          loading={procesando === s.id}
                          onClick={() => void alternarEstado(s.id, s.nombre, s.activo)}
                          data-testid="btn-cambiar-estado-servicio"
                        >
                          {s.activo ? 'Deshabilitar' : 'Habilitar'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {estado.status === 'ok' && (
          <Paginacion pagina={estado.pagina} onCambiar={irA} cargando={actualizando} />
        )}
      </section>
      {dialog}
    </div>
  );
}
