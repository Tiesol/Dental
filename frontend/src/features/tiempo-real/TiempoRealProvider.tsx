import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { conectarTiempoReal } from '@/api/tiempo-real';
import { tokenStore } from '@/api/token';
import { useAuth } from '@/features/auth';
import { textoDelAviso } from './lib/texto-aviso';
import { TiempoRealContext, type AvisoDeCita } from './tiempo-real-context';

const MAXIMO_DE_AVISOS = 3;

type Aviso = { clave: number; texto: string };

// Conexión de avisos en tiempo real mientras hay sesión. Reparte cada aviso a las pantallas
// suscritas (useAvisosDeCitas) y muestra los cambios hechos por otra persona.
export function TiempoRealProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const suscriptores = useRef(new Set<(aviso: AvisoDeCita) => void>());
  const siguienteClave = useRef(0);
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const userId = user?.id;
  const rol = user?.role;

  const repartir = useCallback((aviso: AvisoDeCita) => {
    suscriptores.current.forEach((alRecibir) => alRecibir(aviso));
  }, []);

  useEffect(() => {
    const token = tokenStore.get();
    if (!userId || !rol || !token) return;
    return conectarTiempoReal({
      token,
      alEvento: (evento) => {
        repartir({ tipo: 'cita', evento });
        if (evento.propia) return;
        siguienteClave.current += 1;
        const nuevo = { clave: siguienteClave.current, texto: textoDelAviso(evento, rol) };
        setAvisos((actuales) => [nuevo, ...actuales].slice(0, MAXIMO_DE_AVISOS));
      },
      alReconectar: () => repartir({ tipo: 'reconexion' }),
    });
  }, [userId, rol, repartir]);

  const suscribir = useCallback((alRecibir: (aviso: AvisoDeCita) => void) => {
    suscriptores.current.add(alRecibir);
    return () => {
      suscriptores.current.delete(alRecibir);
    };
  }, []);
  const valor = useMemo(() => ({ suscribir }), [suscribir]);

  const cerrarAviso = (clave: number) =>
    setAvisos((actuales) => actuales.filter((aviso) => aviso.clave !== clave));

  return (
    <TiempoRealContext.Provider value={valor}>
      {children}
      {/* La región existe siempre: los lectores de pantalla anuncian lo que se agrega después. */}
      <div className="avisos" role="status" aria-label="Avisos">
        <ul className="avisos-lista">
          {(userId ? avisos : []).map((aviso) => (
            <li key={aviso.clave} className="aviso">
              <span>{aviso.texto}</span>
              <button
                type="button"
                className="aviso-cerrar"
                aria-label="Cerrar aviso"
                onClick={() => cerrarAviso(aviso.clave)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      </div>
    </TiempoRealContext.Provider>
  );
}
