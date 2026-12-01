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
import {
  CIERRE_NO_AUTENTICADO,
  PLAZO_DE_AUTENTICACION,
  RUTA_TIEMPO_REAL,
} from './realtime.constants';
import { Conexion, RealtimeService } from './realtime.service';

type Socket = Conexion & { close(code: number, reason: string): void };

const ABIERTA = 1;
const ERROR_INTERNO = 1011;
// setTimeout no admite más de ~24,8 días; los tokens duran horas.
const ESPERA_MAXIMA_MS = 2_147_483_647;

// El token llega en el primer mensaje y no en la URL: así no queda en logs ni en el historial.
// Como no hay cookies, otra web no puede abrir una conexión en nombre del usuario.
function tokenDe(data: unknown): string | null {
  if (typeof data !== 'object' || data === null || !('token' in data)) return null;
  const { token } = data;
  return typeof token === 'string' && token.length > 0 ? token : null;
}

// WebSocket de avisos. Los guards globales de HTTP no aplican a los gateways: la autenticación
// se hace aquí con el mismo criterio que la estrategia JWT (AuthService.sesionDelToken).
@WebSocketGateway({ path: RUTA_TIEMPO_REAL, maxPayload: 4096 })
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(RealtimeGateway.name);
  // Plazo para autenticarse y, luego, vencimiento del token: una sola alarma por conexión.
  private readonly alarmas = new Map<Socket, NodeJS.Timeout>();

  constructor(
    private readonly auth: AuthService,
    private readonly realtime: RealtimeService,
    @Inject(PLAZO_DE_AUTENTICACION) private readonly plazoMs: number,
  ) {}

  handleConnection(client: Socket): void {
    this.programarCierre(client, this.plazoMs, 'Autenticación requerida');
  }

  handleDisconnect(client: Socket): void {
    clearTimeout(this.alarmas.get(client));
    this.alarmas.delete(client);
    this.realtime.quitar(client);
  }

  @SubscribeMessage('autenticar')
  async autenticar(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: unknown,
  ): Promise<WsResponse<{ role: Role }> | undefined> {
    const token = tokenDe(data);
    if (!token) {
      client.close(CIERRE_NO_AUTENTICADO, 'Token requerido');
      return undefined;
    }
    try {
      const { user, expira } = await this.auth.sesionDelToken(token);
      if (client.readyState !== ABIERTA) return undefined;
      this.programarCierre(client, expira.getTime() - Date.now(), 'Sesión expirada');
      this.realtime.registrar(client, user);
      return { event: 'autenticado', data: { role: user.role } };
    } catch (err) {
      if (err instanceof DomainError && err.statusCode === 401) {
        client.close(CIERRE_NO_AUTENTICADO, err.message);
      } else {
        // Falla de la app (p. ej. la BD): el cliente puede reintentar más tarde.
        this.logger.error(err);
        client.close(ERROR_INTERNO, 'Error interno');
      }
      return undefined;
    }
  }

  private programarCierre(client: Socket, enMs: number, motivo: string): void {
    clearTimeout(this.alarmas.get(client));
    const alarma = setTimeout(
      () => client.close(CIERRE_NO_AUTENTICADO, motivo),
      Math.min(Math.max(enMs, 0), ESPERA_MAXIMA_MS),
    );
    this.alarmas.set(client, alarma);
  }
}
