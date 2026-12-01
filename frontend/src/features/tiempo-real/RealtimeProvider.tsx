import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { connectRealtime } from '@/api/realtime';
import { tokenStore } from '@/api/token';
import { useAuth } from '@/features/auth';
import { noticeText } from './lib/notice-text';
import { RealtimeContext, type AppointmentNotice } from './realtime-context';

const MAX_NOTICES = 3;

type Toast = { key: number; text: string };

// Conexión de avisos en tiempo real mientras hay sesión. Reparte cada aviso a las pantallas
// suscritas (useAppointmentNotices) y muestra los cambios hechos por otra persona.
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const subscribers = useRef(new Set<(notice: AppointmentNotice) => void>());
  const nextKey = useRef(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const userId = user?.id;
  const role = user?.role;

  const broadcast = useCallback((notice: AppointmentNotice) => {
    subscribers.current.forEach((onNotice) => onNotice(notice));
  }, []);

  useEffect(() => {
    const token = tokenStore.get();
    if (!userId || !role || !token) return;
    return connectRealtime({
      token,
      onEvent: (event) => {
        broadcast({ kind: 'appointment', event });
        if (event.propia) return;
        nextKey.current += 1;
        const toast = { key: nextKey.current, text: noticeText(event, role) };
        setToasts((current) => [toast, ...current].slice(0, MAX_NOTICES));
      },
      onReconnect: () => broadcast({ kind: 'reconnected' }),
    });
  }, [userId, role, broadcast]);

  const subscribe = useCallback((onNotice: (notice: AppointmentNotice) => void) => {
    subscribers.current.add(onNotice);
    return () => {
      subscribers.current.delete(onNotice);
    };
  }, []);
  const value = useMemo(() => ({ subscribe }), [subscribe]);

  const closeToast = (key: number) =>
    setToasts((current) => current.filter((toast) => toast.key !== key));

  return (
    <RealtimeContext.Provider value={value}>
      {children}
      {/* La región existe siempre: los lectores de pantalla anuncian lo que se agrega después. */}
      <div className="avisos" role="status" aria-label="Avisos">
        <ul className="avisos-lista">
          {(userId ? toasts : []).map((toast) => (
            <li key={toast.key} className="aviso">
              <span>{toast.text}</span>
              <button
                type="button"
                className="aviso-cerrar"
                aria-label="Cerrar aviso"
                onClick={() => closeToast(toast.key)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      </div>
    </RealtimeContext.Provider>
  );
}
