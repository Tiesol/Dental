import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { useAuth } from '@/features/auth';
import { citaDePrueba } from '@/test/factories';
import { server } from '@/test/msw/server';
import { esperar, simularTiempoReal } from '@/test/tiempo-real';
import { renderWithProviders } from '@/test/utils';
import { TiempoRealProvider } from './TiempoRealProvider';

function Salir() {
  const { logout } = useAuth();
  return <button onClick={logout}>Salir</button>;
}

function renderProvider(conSesion = true) {
  const sim = simularTiempoReal();
  server.use(sim.handler);
  renderWithProviders(
    <TiempoRealProvider>
      <Salir />
    </TiempoRealProvider>,
    { conSesion },
  );
  return sim;
}

const confirmada = (id = 'c1') => citaDePrueba({ id, estado: 'CONFIRMADA' });
const avisos = () => screen.getByRole('status', { name: 'Avisos' });

describe('TiempoRealProvider', () => {
  it('con sesión se conecta y avisa cuando otra persona cambia una cita', async () => {
    const sim = renderProvider();
    await waitFor(() => expect(sim.conectados()).toBe(1));

    sim.enviarCita({ cambio: 'ESTADO', propia: false, cita: confirmada() });

    await waitFor(() =>
      expect(avisos()).toHaveTextContent(
        'Tu cita de Limpieza dental del martes, 10 de noviembre de 2026, 09:00 ahora está CONFIRMADA.',
      ),
    );
  });

  it('no avisa de un cambio que hizo la misma persona', async () => {
    const sim = renderProvider();
    await waitFor(() => expect(sim.conectados()).toBe(1));

    sim.enviarCita({ cambio: 'ESTADO', propia: true, cita: confirmada('propia') });
    sim.enviarCita({ cambio: 'ESTADO', propia: false, cita: confirmada('ajena') });

    await waitFor(() => expect(within(avisos()).getAllByRole('listitem')).toHaveLength(1));
  });

  it('un aviso se puede cerrar', async () => {
    const sim = renderProvider();
    const user = userEvent.setup();
    await waitFor(() => expect(sim.conectados()).toBe(1));
    sim.enviarCita({ cambio: 'ESTADO', propia: false, cita: confirmada() });
    await waitFor(() => expect(within(avisos()).getAllByRole('listitem')).toHaveLength(1));

    await user.click(within(avisos()).getByRole('button', { name: 'Cerrar aviso' }));

    expect(within(avisos()).queryAllByRole('listitem')).toHaveLength(0);
  });

  it('muestra como máximo los 3 avisos más recientes', async () => {
    const sim = renderProvider();
    await waitFor(() => expect(sim.conectados()).toBe(1));

    for (const estado of ['CONFIRMADA', 'EN_ATENCION', 'FINALIZADA', 'CANCELADA'] as const) {
      sim.enviarCita({ cambio: 'ESTADO', propia: false, cita: citaDePrueba({ estado }) });
    }

    await waitFor(() => expect(avisos()).toHaveTextContent('CANCELADA'));
    expect(within(avisos()).getAllByRole('listitem')).toHaveLength(3);
    expect(avisos()).not.toHaveTextContent('ahora está CONFIRMADA');
  });

  it('sin sesión no abre el WebSocket', async () => {
    const sim = renderProvider(false);

    await esperar(100);

    expect(sim.recibidos).toEqual([]);
  });

  it('al cerrar sesión corta la conexión', async () => {
    const sim = renderProvider();
    const user = userEvent.setup();
    await waitFor(() => expect(sim.conectados()).toBe(1));

    await user.click(screen.getByRole('button', { name: 'Salir' }));

    await waitFor(() => expect(sim.conectados()).toBe(0));
  });
});
