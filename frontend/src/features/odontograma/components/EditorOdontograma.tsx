import { useState, type FormEvent } from 'react';
import { odontogramsApi } from '@/api/endpoints/odontograms';
import type { Finding, FindingType, OdontogramResponse, Surface } from '@/api/types';
import { Button } from '@/shared/components/Button';
import { ErrorMessage } from '@/shared/components/ErrorMessage';
import { Select } from '@/shared/components/Select';
import { SuccessMessage } from '@/shared/components/SuccessMessage';
import {
  FINDING_TYPES,
  allowedSurfaces,
  describeFinding,
  findingLabel,
  sameFinding,
  sortFindings,
  surfaceLabel,
} from '../lib/fdi';
import { OdontogramaGrafico } from './OdontogramaGrafico';
import { TablaHallazgos } from './TablaHallazgos';

type Props = {
  appointmentId: string;
  // Punto de partida: el odontograma de esta cita o, si aún no hay, el último del paciente.
  initial: Finding[];
  onSaved: (odontogram: OdontogramResponse) => void;
};

const TYPE_OPTIONS = FINDING_TYPES.map((type) => ({ value: type, label: findingLabel(type) }));

// El odontólogo elige una pieza, agrega o quita hallazgos y guarda la lista completa. Las reglas
// se reflejan aquí para avisar antes, pero la decisión final es del backend.
export function EditorOdontograma({ appointmentId, initial, onSaved }: Props) {
  const [findings, setFindings] = useState(() => sortFindings(initial));
  const [tooth, setTooth] = useState<number | null>(null);
  const [type, setType] = useState<FindingType>('CARIES');
  const [surface, setSurface] = useState<Surface>('OCLUSAL');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const allowed = allowedSurfaces(type);
  const selectedSurface: Surface | undefined = allowed.includes(surface) ? surface : allowed[0];

  const change = (next: Finding[]) => {
    setFindings(sortFindings(next));
    setError('');
    setSuccess('');
  };

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (tooth === null) return;
    const added: Finding = { pieza: tooth, superficie: selectedSurface ?? null, tipo: type };
    const ofTooth = findings.filter((f) => f.pieza === tooth);
    if (ofTooth.some((f) => sameFinding(f, added))) {
      setError(`${describeFinding(added)} ya está marcado en la pieza ${tooth}.`);
    } else if (
      (type === 'AUSENTE' && ofTooth.length > 0) ||
      ofTooth.some((f) => f.tipo === 'AUSENTE')
    ) {
      setError(`La pieza ${tooth} ausente no puede tener otros hallazgos: quítalos primero.`);
    } else {
      change([...findings, added]);
    }
  };

  const save = async () => {
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      onSaved(await odontogramsApi.save(appointmentId, findings));
      setSuccess('Odontograma guardado.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="odontograma-editor">
      <OdontogramaGrafico findings={findings} selectedTooth={tooth} onSelectTooth={setTooth} />
      {tooth === null ? (
        <p className="muted">Elige una pieza del odontograma para agregar un hallazgo.</p>
      ) : (
        <form className="odontograma-agregar" onSubmit={add} aria-label={`Pieza ${tooth}`}>
          <p className="odontograma-pieza-elegida">Pieza {tooth}</p>
          <Select label="Hallazgo" value={type} options={TYPE_OPTIONS} onChange={setType} />
          {selectedSurface && (
            <Select
              label="Superficie"
              value={selectedSurface}
              options={allowed.map((s) => ({ value: s, label: surfaceLabel(s) }))}
              onChange={setSurface}
            />
          )}
          <div className="form-actions">
            <Button type="submit" variant="secondary" disabled={saving}>
              Agregar hallazgo
            </Button>
          </div>
        </form>
      )}
      <TablaHallazgos
        findings={findings}
        onRemove={(removed) => change(findings.filter((f) => !sameFinding(f, removed)))}
      />
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {success && <SuccessMessage>{success}</SuccessMessage>}
      <div className="form-actions">
        <Button loading={saving} onClick={() => void save()}>
          Guardar odontograma
        </Button>
      </div>
    </div>
  );
}
