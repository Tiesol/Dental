import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  CredencialesInvalidasError,
  EmailYaRegistradoError,
  TokenInvalidoError,
  UsuarioNoDisponibleError,
} from '../../common/errors/domain-error';
import { toPublicUser } from '../users/domain/public-user';
import { CurrentUserData } from '../../common/types/current-user';
import { PublicUser, UserRecord } from '../users/domain/user';
import { UsersService } from '../users/users.service';
import { toCurrentUser } from './domain/current-user';
import { normalizeEmail } from './domain/normalize-email';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtPayload } from './jwt-payload';
import { PasswordHasher } from '../../common/security/password-hasher';

export type LoginResult = { accessToken: string; user: PublicUser };
export type SesionDeToken = { user: CurrentUserData; expira: Date };

// Hash bcrypt (costo 10, igual al real) de un texto aleatorio que nadie conoce. Solo sirve para
// gastar el mismo tiempo de bcrypt cuando el email no existe.
const HASH_DE_RELLENO = '$2b$10$FphyStJOYScq5b7s3TgjdewYAgw91JkjyxIC1.hB/BQ3NMfdr69uO';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly hasher: PasswordHasher,
  ) {}

  // Registro público: siempre PACIENTE (el rol jamás se toma del cliente).
  async register(dto: RegisterDto): Promise<PublicUser> {
    const email = normalizeEmail(dto.email);
    if (await this.users.findByEmail(email)) {
      throw new EmailYaRegistradoError();
    }

    const passwordHash = await this.hasher.hash(dto.password);
    const user = await this.users.createPatient({
      email,
      passwordHash,
      nombre: dto.nombre,
      apellido: dto.apellido,
      telefono: dto.telefono,
    });
    return toPublicUser(user);
  }

  async login(dto: LoginDto): Promise<LoginResult> {
    const user = await this.users.findByEmail(normalizeEmail(dto.email));
    // Se compara SIEMPRE contra un hash (el real o uno de relleno) para que la respuesta tarde
    // lo mismo exista o no el email, y no se pueda averiguar qué cuentas existen midiendo tiempos.
    const passwordOk = await this.hasher.compare(
      dto.password,
      user?.passwordHash ?? HASH_DE_RELLENO,
    );
    if (!user || !user.activo || !passwordOk) {
      throw new CredencialesInvalidasError();
    }

    const accessToken = await this.jwt.signAsync(buildPayload(user));
    return { accessToken, user: toPublicUser(user) };
  }

  // Para el WebSocket, que recibe el token en un mensaje y no pasa por Passport. Igual que la
  // estrategia JWT: firma y vencimiento, y luego el usuario debe seguir existiendo y activo.
  async sesionDelToken(token: string): Promise<SesionDeToken> {
    let payload: JwtPayload & { exp: number };
    try {
      payload = await this.jwt.verifyAsync<JwtPayload & { exp: number }>(token);
    } catch {
      throw new TokenInvalidoError();
    }
    const user = await this.users.findById(payload.sub);
    if (!user || !user.activo) {
      throw new UsuarioNoDisponibleError();
    }
    return { user: toCurrentUser(user), expira: new Date(payload.exp * 1000) };
  }

  async me(userId: string): Promise<PublicUser> {
    const user = await this.users.findById(userId);
    if (!user || !user.activo) {
      throw new UsuarioNoDisponibleError();
    }
    return toPublicUser(user);
  }
}

function buildPayload(user: UserRecord): JwtPayload {
  return {
    sub: user.id,
    email: user.email,
    role: user.role,
    ...(user.patient ? { patientId: user.patient.id } : {}),
    ...(user.dentist ? { dentistId: user.dentist.id } : {}),
  };
}
