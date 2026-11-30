import { useCallback } from 'react';
import { dentistsApi } from '@/api/endpoints/dentists';
import type { DentistPublicResponse } from '@/api/types';
import { Button } from '@/shared/components/Button';
import { EmptyState } from '@/shared/components/EmptyState';
import { ErrorMessage } from '@/shared/components/ErrorMessage';
import { LoadingState } from '@/shared/components/LoadingState';
import { Paginacion } from '@/shared/components/Paginacion';
import { usePaginado } from '@/shared/hooks/usePaginado';

type Props = { serviceId: string; onElegir: (odontologo: DentistPublicResponse) => void };

// Solo odontólogos que aceptan citas y realizan el servicio: lo filtra el backend.
export function PasoOdontologo({ serviceId, onElegir }: Props) {
  const cargar = useCallback(
    (page: number, signal: AbortSignal) => dentistsApi.listar({ page, serviceId }, signal),
    [serviceId],
  );
  const { estado, irA } = usePaginado(cargar);

  return (
    <section className="card" aria-labelledby="titulo-paso-odontologo">
      <h2 id="titulo-paso-odontologo">2. Elige un odontólogo</h2>
      {estado.status === 'cargando' && <LoadingState />}
      {estado.status === 'error' && <ErrorMessage>{estado.mensaje}</ErrorMessage>}
      {estado.status === 'ok' && estado.pagina.total === 0 && (
        <EmptyState
          title="No hay odontólogos para este servicio"
          description="Elige otro servicio."
        />
      )}
      {estado.status === 'ok' && estado.pagina.items.length > 0 && (
        <ul className="service-list" aria-busy={estado.actualizando}>
          {estado.pagina.items.map((odontologo) => (
            <li className="service" key={odontologo.id}>
              <div className="service-text">
                <strong>{odontologo.nombre}</strong>
                <span className="muted">{odontologo.especialidad}</span>
              </div>
              <Button
                variant="secondary"
                aria-label={`Elegir ${odontologo.nombre}`}
                onClick={() => onElegir(odontologo)}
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
          etiqueta="Páginas de odontólogos"
        />
      )}
    </section>
  );
}
