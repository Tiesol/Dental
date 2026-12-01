import { useState, type FormEvent } from 'react';
import { odontogramasApi } from '@/api/endpoints/odontograms';
import type { Hallazgo, OdontogramaResponse, Superficie, TipoDeHallazgo } from '@/api/types';
import { Button } from '@/shared/components/Button';
import { ErrorMessage } from '@/shared/components/ErrorMessage';
import { Select } from '@/shared/components/Select';
import { SuccessMessage } from '@/shared/components/SuccessMessage';
import {
  TIPOS_DE_HALLAZGO,
  describirHallazgo,
  etiquetaHallazgo,
  etiquetaSuperficie,
  mismoHallazgo,
  ordenarHallazgos,
  superficiesPermitidas,
} from '../lib/fdi';
import { OdontogramaGrafico } from './OdontogramaGrafico';
import { TablaHallazgos } from './TablaHallazgos';

type Props = {
  citaId: string;
  // Punto de partida: el odontograma de esta cita o, si aún no hay, el último del paciente.
  inicial: Hallazgo[];
  onGuardado: (odontograma: OdontogramaResponse) => void;
};

const OPCIONES_TIPO = TIPOS_DE_HALLAZGO.map((tipo) => ({
  value: tipo,
  label: etiquetaHallazgo(tipo),
}));

// El odontólogo elige una pieza, agrega o quita hallazgos y guarda la lista completa. Las reglas
// se reflejan aquí para avisar antes, pero la decisión final es del backend.
export function EditorOdontograma({ citaId, inicial, onGuardado }: Props) {
  const [hallazgos, setHallazgos] = useState(() => ordenarHallazgos(inicial));
  const [pieza, setPieza] = useState<number | null>(null);
  const [tipo, setTipo] = useState<TipoDeHallazgo>('CARIES');
  const [superficie, setSuperficie] = useState<Superficie>('OCLUSAL');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');

  const permitidas = superficiesPermitidas(tipo);
  const superficieElegida: Superficie | undefined = permitidas.includes(superficie)
    ? superficie
    : permitidas[0];

  const cambiar = (nuevos: Hallazgo[]) => {
    setHallazgos(ordenarHallazgos(nuevos));
    setError('');
    setExito('');
  };

  const agregar = (e: FormEvent) => {
    e.preventDefault();
    if (pieza === null) return;
    const nuevo: Hallazgo = { pieza, superficie: superficieElegida ?? null, tipo };
    const dePieza = hallazgos.filter((h) => h.pieza === pieza);
    if (dePieza.some((h) => mismoHallazgo(h, nuevo))) {
      setError(`${describirHallazgo(nuevo)} ya está marcado en la pieza ${pieza}.`);
    } else if (
      (tipo === 'AUSENTE' && dePieza.length > 0) ||
      dePieza.some((h) => h.tipo === 'AUSENTE')
    ) {
      setError(`La pieza ${pieza} ausente no puede tener otros hallazgos: quítalos primero.`);
    } else {
      cambiar([...hallazgos, nuevo]);
    }
  };

  const guardar = async () => {
    setError('');
    setExito('');
    setGuardando(true);
    try {
      onGuardado(await odontogramasApi.guardar(citaId, hallazgos));
      setExito('Odontograma guardado.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="odontograma-editor">
      <OdontogramaGrafico hallazgos={hallazgos} piezaElegida={pieza} onElegirPieza={setPieza} />
      {pieza === null ? (
        <p className="muted">Elige una pieza del odontograma para agregar un hallazgo.</p>
      ) : (
        <form className="odontograma-agregar" onSubmit={agregar} aria-label={`Pieza ${pieza}`}>
          <p className="odontograma-pieza-elegida">Pieza {pieza}</p>
          <Select label="Hallazgo" value={tipo} options={OPCIONES_TIPO} onChange={setTipo} />
          {superficieElegida && (
            <Select
              label="Superficie"
              value={superficieElegida}
              options={permitidas.map((s) => ({ value: s, label: etiquetaSuperficie(s) }))}
              onChange={setSuperficie}
            />
          )}
          <div className="form-actions">
            <Button type="submit" variant="secondary" disabled={guardando}>
              Agregar hallazgo
            </Button>
          </div>
        </form>
      )}
      <TablaHallazgos
        hallazgos={hallazgos}
        onQuitar={(quitado) => cambiar(hallazgos.filter((h) => !mismoHallazgo(h, quitado)))}
      />
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {exito && <SuccessMessage>{exito}</SuccessMessage>}
      <div className="form-actions">
        <Button loading={guardando} onClick={() => void guardar()}>
          Guardar odontograma
        </Button>
      </div>
    </div>
  );
}
