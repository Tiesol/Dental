import { Injectable } from '@nestjs/common';
import {
  EmailAlreadyRegisteredError,
  OwnAccountOperationError,
  WrongCurrentPasswordError,
  ResourceNotFoundError,
} from '../../common/errors/domain-error';
import { mapPage, Page } from '../../common/pagination/page';
import { pageRequestOf } from '../../common/pagination/page.query';
import { PasswordHasher } from '../../common/security/password-hasher';
import { normalizeEmail } from '../auth/domain/normalize-email';
import { buildProfileChanges } from './domain/profile-changes';
import { toUserDetail } from './domain/public-user';
import { matchesAdminName, searchTerms } from './domain/user-search';
import { NewPatientUser, NewStaffUser, UserDetail, UserRecord } from './domain/user';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { ListUsersQuery } from './dto/list-users.query';
import { UpdateMyProfileDto } from './dto/update-my-profile.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersRepository } from './users.repository';

// Casos de uso sobre usuarios. Es lo único que otros módulos (auth) pueden importar de este.
@Injectable()
export class UsersService {
  constructor(
    private readonly users: UsersRepository,
    private readonly hasher: PasswordHasher,
  ) {}

  // ---- Usados por auth ----

  findByEmail(email: string): Promise<UserRecord | null> {
    return this.users.findByEmail(email);
  }

  findById(id: string): Promise<UserRecord | null> {
    return this.users.findById(id);
  }

  createPatient(data: NewPatientUser): Promise<UserRecord> {
    return this.users.createPatient(data);
  }

  // ---- Gestión por el ADMIN ----

  async findAll(query: ListUsersQuery): Promise<Page<UserDetail>> {
    const search = searchTerms(query.q).map((text) => ({
      text,
      includesAdmin: matchesAdminName(text),
    }));
    const page = await this.users.findAll({ role: query.role, search }, pageRequestOf(query));
    return mapPage(page, toUserDetail);
  }

  async findOne(id: string): Promise<UserDetail> {
    return toUserDetail(await this.getOrThrow(id));
  }

  async createStaff(dto: CreateUserDto): Promise<UserDetail> {
    const email = normalizeEmail(dto.email);
    await this.assertEmailAvailable(email);

    const passwordHash = await this.hasher.hash(dto.password);
    const data: NewStaffUser =
      dto.role === 'ODONTOLOGO'
        ? {
            role: 'ODONTOLOGO',
            email,
            passwordHash,
            nombre: dto.nombre!.trim(),
            especialidad: dto.especialidad!.trim(),
          }
        : { role: 'ADMIN', email, passwordHash };
    return toUserDetail(await this.users.createStaff(data));
  }

  // Alta de un odontólogo junto con los servicios que realiza (lo usa el módulo dentists, que ya
  // validó que los servicios existen).
  async createDentist(data: {
    email: string;
    password: string;
    nombre: string;
    especialidad: string;
    serviceIds: string[];
  }): Promise<UserRecord> {
    const email = normalizeEmail(data.email);
    await this.assertEmailAvailable(email);
    return this.users.createStaff({
      role: 'ODONTOLOGO',
      email,
      passwordHash: await this.hasher.hash(data.password),
      nombre: data.nombre.trim(),
      especialidad: data.especialidad.trim(),
      serviceIds: data.serviceIds,
    });
  }

  async update(id: string, dto: UpdateUserDto): Promise<UserDetail> {
    const user = await this.getOrThrow(id);
    const { email, ...profile } = dto;
    const changes = buildProfileChanges(user.role, profile);

    if (email !== undefined) {
      const created = normalizeEmail(email);
      if (created !== user.email) {
        await this.assertEmailAvailable(created);
        changes.email = created;
      }
    }
    return toUserDetail(await this.users.update(id, changes));
  }

  // Habilitar / deshabilitar una cuenta. Un ADMIN no puede deshabilitarse a sí mismo
  // (así siempre queda al menos un ADMIN activo capaz de revertir el cambio).
  async changeStatus(actorId: string, id: string, active: boolean): Promise<UserDetail> {
    if (actorId === id) {
      throw new OwnAccountOperationError();
    }
    await this.getOrThrow(id);
    return toUserDetail(await this.users.setActive(id, active));
  }

  // ---- Cuenta propia ----

  async updateMyProfile(userId: string, dto: UpdateMyProfileDto): Promise<UserDetail> {
    const user = await this.getOrThrow(userId);
    const changes = buildProfileChanges(user.role, dto);
    return toUserDetail(await this.users.update(userId, changes));
  }

  async changePassword(userId: string, dto: ChangePasswordDto): Promise<void> {
    const user = await this.getOrThrow(userId);
    if (!(await this.hasher.compare(dto.passwordActual, user.passwordHash))) {
      throw new WrongCurrentPasswordError();
    }
    await this.users.updatePasswordHash(userId, await this.hasher.hash(dto.passwordNueva));
  }

  private async getOrThrow(id: string): Promise<UserRecord> {
    const user = await this.users.findById(id);
    if (!user) {
      throw new ResourceNotFoundError('Usuario');
    }
    return user;
  }

  private async assertEmailAvailable(email: string): Promise<void> {
    if (await this.users.findByEmail(email)) {
      throw new EmailAlreadyRegisteredError();
    }
  }
}
