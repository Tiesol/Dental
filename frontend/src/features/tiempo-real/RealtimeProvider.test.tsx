import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { useAuth } from '@/features/auth';
import { testAppointment } from '@/test/factories';
import { server } from '@/test/msw/server';
import { wait, simulateRealtime } from '@/test/realtime';
import { renderWithProviders } from '@/test/utils';
import { RealtimeProvider } from './RealtimeProvider';

function Salir() {
  const { logout } = useAuth();
  return <button onClick={logout}>Salir</button>;
}

function renderProvider(withSession = true) {
  const sim = simulateRealtime();
  server.use(sim.handler);
  renderWithProviders(
    <RealtimeProvider>
      <Salir />
    </RealtimeProvider>,
    { withSession },
  );
  return sim;
}

const confirmed = (id = 'c1') => testAppointment({ id, estado: 'CONFIRMADA' });
const notices = () => screen.getByRole('status', { name: 'Avisos' });

describe('TiempoRealProvider', () => {
  it('con sesión se conecta y avisa cuando otra persona cambia una cita', async () => {
    const sim = renderProvider();
    await waitFor(() => expect(sim.connected()).toBe(1));

    sim.sendAppointment({ cambio: 'ESTADO', propia: false, cita: confirmed() });

    await waitFor(() =>
      expect(notices()).toHaveTextContent(
        'Tu cita de Limpieza dental del martes, 10 de noviembre de 2026, 09:00 ahora está CONFIRMADA.',
      ),
    );
  });

  it('no avisa de un cambio que hizo la misma persona', async () => {
    const sim = renderProvider();
    await waitFor(() => expect(sim.connected()).toBe(1));

    sim.sendAppointment({ cambio: 'ESTADO', propia: true, cita: confirmed('propia') });
    sim.sendAppointment({ cambio: 'ESTADO', propia: false, cita: confirmed('ajena') });

    await waitFor(() => expect(within(notices()).getAllByRole('listitem')).toHaveLength(1));
  });

  it('un aviso se puede cerrar', async () => {
    const sim = renderProvider();
    const user = userEvent.setup();
    await waitFor(() => expect(sim.connected()).toBe(1));
    sim.sendAppointment({ cambio: 'ESTADO', propia: false, cita: confirmed() });
    await waitFor(() => expect(within(notices()).getAllByRole('listitem')).toHaveLength(1));

    await user.click(within(notices()).getByRole('button', { name: 'Cerrar aviso' }));

    expect(within(notices()).queryAllByRole('listitem')).toHaveLength(0);
  });

  it('muestra como máximo los 3 avisos más recientes', async () => {
    const sim = renderProvider();
    await waitFor(() => expect(sim.connected()).toBe(1));

    for (const estado of ['CONFIRMADA', 'EN_ATENCION', 'FINALIZADA', 'CANCELADA'] as const) {
      sim.sendAppointment({ cambio: 'ESTADO', propia: false, cita: testAppointment({ estado }) });
    }

    await waitFor(() => expect(notices()).toHaveTextContent('CANCELADA'));
    expect(within(notices()).getAllByRole('listitem')).toHaveLength(3);
    expect(notices()).not.toHaveTextContent('ahora está CONFIRMADA');
  });

  it('sin sesión no abre el WebSocket', async () => {
    const sim = renderProvider(false);

    await wait(100);

    expect(sim.received).toEqual([]);
  });

  it('al cerrar sesión corta la conexión', async () => {
    const sim = renderProvider();
    const user = userEvent.setup();
    await waitFor(() => expect(sim.connected()).toBe(1));

    await user.click(screen.getByRole('button', { name: 'Salir' }));

    await waitFor(() => expect(sim.connected()).toBe(0));
  });
});
