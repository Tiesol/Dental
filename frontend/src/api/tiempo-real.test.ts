import { waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { citaDePrueba } from '@/test/factories';
import { server } from '@/test/msw/server';
import { esperar, simularTiempoReal } from '@/test/tiempo-real';
import { conectarTiempoReal, urlDeTiempoReal, type EventoCita } from './tiempo-real';

const EVENTO: EventoCita = {
  cambio: 'ESTADO',
  propia: false,
  cita: citaDePrueba({ estado: 'CONFIRMADA' }),
};

describe('conectarTiempoReal', () => {
  let cerrar: (() => void) | undefined;
  afterEach(() => cerrar?.());

  it('se autentica con el token apenas abre la conexión', async () => {
    const sim = simularTiempoReal();
    server.use(sim.handler);

    cerrar = conectarTiempoReal({ token: 'mi-token', alEvento: vi.fn() });

    await waitFor(() =>
      expect(sim.recibidos).toEqual([{ event: 'autenticar', data: { token: 'mi-token' } }]),
    );
  });

  it('entrega cada aviso de cita que llega', async () => {
    const sim = simularTiempoReal();
    server.use(sim.handler);
    const alEvento = vi.fn();
    cerrar = conectarTiempoReal({ token: 't', alEvento });
    await waitFor(() => expect(sim.conectados()).toBe(1));

    sim.enviarCita(EVENTO);

    await waitFor(() => expect(alEvento).toHaveBeenCalledWith(EVENTO));
  });

  it('ignora mensajes que no entiende sin cortar la conexión', async () => {
    const sim = simularTiempoReal();
    server.use(sim.handler);
    const alEvento = vi.fn();
    cerrar = conectarTiempoReal({ token: 't', alEvento });
    await waitFor(() => expect(sim.conectados()).toBe(1));

    sim.enviarCrudo('esto no es JSON');
    sim.enviarCrudo(JSON.stringify({ event: 'otra.cosa', data: {} }));
    sim.enviarCrudo(JSON.stringify({ event: 'cita.actualizada', data: { sin: 'cita' } }));
    sim.enviarCita(EVENTO);

    await waitFor(() => expect(alEvento).toHaveBeenCalledTimes(1));
    expect(alEvento).toHaveBeenCalledWith(EVENTO);
  });

  it('si la conexión se corta, reconecta y pide recargar lo que pudo perderse', async () => {
    const sim = simularTiempoReal();
    server.use(sim.handler);
    const alReconectar = vi.fn();
    cerrar = conectarTiempoReal({ token: 't', alEvento: vi.fn(), alReconectar, esperasMs: [10] });
    await waitFor(() => expect(sim.conectados()).toBe(1));
    expect(alReconectar).not.toHaveBeenCalled();

    sim.cortar();

    await waitFor(() => expect(alReconectar).toHaveBeenCalledTimes(1));
    expect(sim.autenticaciones()).toHaveLength(2);
  });

  it('no reconecta si el servidor rechaza el token (cierre 4001)', async () => {
    const sim = simularTiempoReal({ aceptar: false });
    server.use(sim.handler);

    cerrar = conectarTiempoReal({ token: 'vencido', alEvento: vi.fn(), esperasMs: [10] });
    await waitFor(() => expect(sim.autenticaciones()).toHaveLength(1));
    await esperar(100);

    expect(sim.autenticaciones()).toHaveLength(1);
  });

  it('al cerrar corta la conexión y no vuelve a conectar', async () => {
    const sim = simularTiempoReal();
    server.use(sim.handler);
    const cerrarAhora = conectarTiempoReal({ token: 't', alEvento: vi.fn(), esperasMs: [10] });
    await waitFor(() => expect(sim.conectados()).toBe(1));

    cerrarAhora();

    await waitFor(() => expect(sim.conectados()).toBe(0));
    await esperar(100);
    expect(sim.autenticaciones()).toHaveLength(1);
  });
});

describe('urlDeTiempoReal', () => {
  it.each([
    ['http://localhost:3000/api/v1', 'ws://localhost:3000/api/v1/ws'],
    ['https://clinica.example/api/v1/', 'wss://clinica.example/api/v1/ws'],
  ])('arma la URL del WebSocket a partir de la API %s', (api, esperado) => {
    expect(urlDeTiempoReal(api)).toBe(esperado);
  });
});
