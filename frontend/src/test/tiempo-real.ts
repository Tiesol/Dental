import { ws } from 'msw';
import { URL_TIEMPO_REAL, type EventoCita } from '@/api/tiempo-real';

type Cliente = { send(data: string): void; close(code?: number, reason?: string): void };

// Simula el WebSocket del backend: responde "autenticado" al mensaje con el token (o cierra con
// 4001 si `aceptar` es false) y permite empujar avisos a los clientes conectados.
export function simularTiempoReal({ aceptar = true } = {}) {
  const canal = ws.link(URL_TIEMPO_REAL);
  const clientes = new Set<Cliente>();
  const recibidos: unknown[] = [];

  const handler = canal.addEventListener('connection', ({ client }) => {
    client.addEventListener('message', (event) => {
      const mensaje = JSON.parse(String(event.data)) as { event: string };
      recibidos.push(mensaje);
      if (mensaje.event !== 'autenticar') return;
      if (!aceptar) {
        client.close(4001, 'Token inválido');
        return;
      }
      clientes.add(client);
      client.send(JSON.stringify({ event: 'autenticado', data: { role: 'PACIENTE' } }));
    });
    client.addEventListener('close', () => clientes.delete(client));
  });

  const enviarCrudo = (texto: string) => clientes.forEach((c) => c.send(texto));

  return {
    handler,
    recibidos,
    autenticaciones: () => recibidos.filter((m) => (m as { event: string }).event === 'autenticar'),
    conectados: () => clientes.size,
    enviarCrudo,
    enviarCita: (evento: EventoCita) =>
      enviarCrudo(JSON.stringify({ event: 'cita.actualizada', data: evento })),
    // El servidor se reinicia: corta a todos sin el código de token inválido.
    cortar: () => clientes.forEach((c) => c.close(1012, 'Reinicio')),
  };
}

export const esperar = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
