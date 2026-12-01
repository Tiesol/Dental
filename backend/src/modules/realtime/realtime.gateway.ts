import { Inject, Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WsResponse,
} from '@nestjs/websockets';
import { DomainError } from '../../common/errors/domain-error';
import { Role } from '../../common/types/role';
import { AuthService } from '../auth/auth.service';
import { AUTH_TIMEOUT, CLOSE_UNAUTHENTICATED, REALTIME_PATH } from './realtime.constants';
import { Connection, RealtimeService } from './realtime.service';

type Socket = Connection & { close(code: number, reason: string): void };

const OPEN = 1;
const INTERNAL_ERROR = 1011;
// setTimeout no admite más de ~24,8 días; los tokens duran horas.
const MAX_TIMEOUT_MS = 2_147_483_647;

// El token llega en el primer mensaje y no en la URL: así no queda en logs ni en el historial.
// Como no hay cookies, otra web no puede abrir una conexión en nombre del usuario.
function tokenFrom(data: unknown): string | null {
  if (typeof data !== 'object' || data === null || !('token' in data)) return null;
  const { token } = data;
  return typeof token === 'string' && token.length > 0 ? token : null;
}

// WebSocket de avisos. Los guards globales de HTTP no aplican a los gateways: la autenticación
// se hace aquí con el mismo criterio que la estrategia JWT (AuthService.sessionFromToken).
@WebSocketGateway({ path: REALTIME_PATH, maxPayload: 4096 })
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(RealtimeGateway.name);
  // Plazo para autenticarse y, luego, vencimiento del token: una sola alarma por conexión.
  private readonly timers = new Map<Socket, NodeJS.Timeout>();

  constructor(
    private readonly auth: AuthService,
    private readonly realtime: RealtimeService,
    @Inject(AUTH_TIMEOUT) private readonly authTimeoutMs: number,
  ) {}

  handleConnection(client: Socket): void {
    this.scheduleClose(client, this.authTimeoutMs, 'Autenticación requerida');
  }

  handleDisconnect(client: Socket): void {
    clearTimeout(this.timers.get(client));
    this.timers.delete(client);
    this.realtime.remove(client);
  }

  // El nombre del mensaje es parte del contrato con el frontend.
  @SubscribeMessage('autenticar')
  async authenticate(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: unknown,
  ): Promise<WsResponse<{ role: Role }> | undefined> {
    const token = tokenFrom(data);
    if (!token) {
      client.close(CLOSE_UNAUTHENTICATED, 'Token requerido');
      return undefined;
    }
    try {
      const { user, expiresAt } = await this.auth.sessionFromToken(token);
      if (client.readyState !== OPEN) return undefined;
      this.scheduleClose(client, expiresAt.getTime() - Date.now(), 'Sesión expirada');
      this.realtime.register(client, user);
      return { event: 'autenticado', data: { role: user.role } };
    } catch (err) {
      if (err instanceof DomainError && err.statusCode === 401) {
        client.close(CLOSE_UNAUTHENTICATED, err.message);
      } else {
        // Falla de la app (p. ej. la BD): el cliente puede reintentar más tarde.
        this.logger.error(err);
        client.close(INTERNAL_ERROR, 'Error interno');
      }
      return undefined;
    }
  }

  private scheduleClose(client: Socket, inMs: number, reason: string): void {
    clearTimeout(this.timers.get(client));
    const timer = setTimeout(
      () => client.close(CLOSE_UNAUTHENTICATED, reason),
      Math.min(Math.max(inMs, 0), MAX_TIMEOUT_MS),
    );
    this.timers.set(client, timer);
  }
}
