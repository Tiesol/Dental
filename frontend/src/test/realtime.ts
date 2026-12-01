import { ws } from 'msw';
import { REALTIME_URL, type AppointmentEvent } from '@/api/realtime';

type Client = { send(data: string): void; close(code?: number, reason?: string): void };

// Simula el WebSocket del backend: responde "autenticado" al mensaje con el token (o cierra con
// 4001 si `accept` es false) y permite empujar avisos a los clientes conectados.
export function simulateRealtime({ accept = true } = {}) {
  const channel = ws.link(REALTIME_URL);
  const clients = new Set<Client>();
  const received: unknown[] = [];

  const handler = channel.addEventListener('connection', ({ client }) => {
    client.addEventListener('message', (event) => {
      const message = JSON.parse(String(event.data)) as { event: string };
      received.push(message);
      if (message.event !== 'autenticar') return;
      if (!accept) {
        client.close(4001, 'Token inválido');
        return;
      }
      clients.add(client);
      client.send(JSON.stringify({ event: 'autenticado', data: { role: 'PACIENTE' } }));
    });
    client.addEventListener('close', () => clients.delete(client));
  });

  const sendRaw = (text: string) => clients.forEach((c) => c.send(text));

  return {
    handler,
    received,
    authentications: () => received.filter((m) => (m as { event: string }).event === 'autenticar'),
    connected: () => clients.size,
    sendRaw,
    sendAppointment: (event: AppointmentEvent) =>
      sendRaw(JSON.stringify({ event: 'cita.actualizada', data: event })),
    // El servidor se reinicia: corta a todos sin el código de token inválido.
    drop: () => clients.forEach((c) => c.close(1012, 'Reinicio')),
  };
}

export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
