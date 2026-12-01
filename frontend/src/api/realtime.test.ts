import { waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { testAppointment } from '@/test/factories';
import { server } from '@/test/msw/server';
import { wait, simulateRealtime } from '@/test/realtime';
import { connectRealtime, realtimeUrl, type AppointmentEvent } from './realtime';

const EVENTO: AppointmentEvent = {
  cambio: 'ESTADO',
  propia: false,
  cita: testAppointment({ estado: 'CONFIRMADA' }),
};

describe('conectarTiempoReal', () => {
  let close: (() => void) | undefined;
  afterEach(() => close?.());

  it('se autentica con el token apenas abre la conexión', async () => {
    const sim = simulateRealtime();
    server.use(sim.handler);

    close = connectRealtime({ token: 'mi-token', onEvent: vi.fn() });

    await waitFor(() =>
      expect(sim.received).toEqual([{ event: 'autenticar', data: { token: 'mi-token' } }]),
    );
  });

  it('entrega cada aviso de cita que llega', async () => {
    const sim = simulateRealtime();
    server.use(sim.handler);
    const onEvent = vi.fn();
    close = connectRealtime({ token: 't', onEvent });
    await waitFor(() => expect(sim.connected()).toBe(1));

    sim.sendAppointment(EVENTO);

    await waitFor(() => expect(onEvent).toHaveBeenCalledWith(EVENTO));
  });

  it('ignora mensajes que no entiende sin cortar la conexión', async () => {
    const sim = simulateRealtime();
    server.use(sim.handler);
    const onEvent = vi.fn();
    close = connectRealtime({ token: 't', onEvent });
    await waitFor(() => expect(sim.connected()).toBe(1));

    sim.sendRaw('esto no es JSON');
    sim.sendRaw(JSON.stringify({ event: 'otra.cosa', data: {} }));
    sim.sendRaw(JSON.stringify({ event: 'cita.actualizada', data: { sin: 'cita' } }));
    sim.sendAppointment(EVENTO);

    await waitFor(() => expect(onEvent).toHaveBeenCalledTimes(1));
    expect(onEvent).toHaveBeenCalledWith(EVENTO);
  });

  it('si la conexión se corta, reconecta y pide recargar lo que pudo perderse', async () => {
    const sim = simulateRealtime();
    server.use(sim.handler);
    const onReconnect = vi.fn();
    close = connectRealtime({ token: 't', onEvent: vi.fn(), onReconnect, retryDelaysMs: [10] });
    await waitFor(() => expect(sim.connected()).toBe(1));
    expect(onReconnect).not.toHaveBeenCalled();

    sim.drop();

    await waitFor(() => expect(onReconnect).toHaveBeenCalledTimes(1));
    expect(sim.authentications()).toHaveLength(2);
  });

  it('no reconecta si el servidor rechaza el token (cierre 4001)', async () => {
    const sim = simulateRealtime({ accept: false });
    server.use(sim.handler);

    close = connectRealtime({ token: 'vencido', onEvent: vi.fn(), retryDelaysMs: [10] });
    await waitFor(() => expect(sim.authentications()).toHaveLength(1));
    await wait(100);

    expect(sim.authentications()).toHaveLength(1);
  });

  it('al cerrar corta la conexión y no vuelve a conectar', async () => {
    const sim = simulateRealtime();
    server.use(sim.handler);
    const closeNow = connectRealtime({ token: 't', onEvent: vi.fn(), retryDelaysMs: [10] });
    await waitFor(() => expect(sim.connected()).toBe(1));

    closeNow();

    await waitFor(() => expect(sim.connected()).toBe(0));
    await wait(100);
    expect(sim.authentications()).toHaveLength(1);
  });
});

describe('urlDeTiempoReal', () => {
  it.each([
    ['http://localhost:3000/api/v1', 'ws://localhost:3000/api/v1/ws'],
    ['https://clinica.example/api/v1/', 'wss://clinica.example/api/v1/ws'],
  ])('arma la URL del WebSocket a partir de la API %s', (api, expected) => {
    expect(realtimeUrl(api)).toBe(expected);
  });
});
