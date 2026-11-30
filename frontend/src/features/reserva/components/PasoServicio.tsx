import { useCallback } from 'react';
import { servicesApi } from '@/api/endpoints/services';
import type { ServiceResponse } from '@/api/types';
import { Button } from '@/shared/components/Button';
import { EmptyState } from '@/shared/components/EmptyState';
import { ErrorMessage } from '@/shared/components/ErrorMessage';
import { LoadingState } from '@/shared/components/LoadingState';
import { Paginacion } from '@/shared/components/Paginacion';
import { usePaginado } from '@/shared/hooks/usePaginado';
import { formatearDuracion } from '@/shared/lib/formato';

type Props = { onElegir: (servicio: ServiceResponse) => void };

export function PasoServicio({ onElegir }: Props) {
  const cargar = useCallback(
    (page: number, signal: AbortSignal) => servicesApi.listar({ page }, signal),
    [],
  );
  const { estado, irA } = usePaginado(cargar);

  return (
    <section className="card" aria-labelledby="titulo-paso-servicio">
      <h2 id="titulo-paso-servicio">1. Elige un servicio</h2>
      {estado.status === 'cargando' && <LoadingState />}
      {estado.status === 'error' && <ErrorMessage>{estado.mensaje}</ErrorMessage>}
      {estado.status === 'ok' && estado.pagina.total === 0 && (
        <EmptyState title="No hay servicios disponibles" />
      )}
      {estado.status === 'ok' && estado.pagina.items.length > 0 && (
        <ul className="service-list" aria-busy={estado.actualizando}>
          {estado.pagina.items.map((servicio) => (
            <li className="service" key={servicio.id}>
              <div className="service-text">
                <strong>{servicio.nombre}</strong>
                <span className="muted">
                  {servicio.descripcion} · {formatearDuracion(servicio.duracionMin)}
                </span>
              </div>
              <Button
                variant="secondary"
                aria-label={`Elegir ${servicio.nombre}`}
                onClick={() => onElegir(servicio)}
              >
                Elegir
              </Button>
            </li>
          ))}
        </ul>
      )}
      {estado.status === 'ok' && (
        <Paginacion
          pagina={estado.pagina}
          onCambiar={irA}
          cargando={estado.actualizando}
          etiqueta="Páginas de servicios"
        />
      )}
    </section>
  );
}
