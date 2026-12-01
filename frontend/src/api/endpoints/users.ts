import { http } from '../http';
import { withQuery } from '../pagination';
import type {
  ChangePasswordRequest,
  CreateUserRequest,
  Page,
  UpdateMyProfileRequest,
  UpdateUserRequest,
  UserDetail,
  UserFiltersRequest,
} from '../types';

export const usersApi = {
  // Solo ADMIN
  list: (filters: UserFiltersRequest = {}, signal?: AbortSignal) =>
    http.get<Page<UserDetail>>(withQuery('/users', filters), signal),
  get: (id: string) => http.get<UserDetail>(`/users/${id}`),
  create: (body: CreateUserRequest) => http.post<UserDetail>('/users', body),
  update: (id: string, body: UpdateUserRequest) => http.patch<UserDetail>(`/users/${id}`, body),
  changeStatus: (id: string, active: boolean) =>
    http.patch<UserDetail>(`/users/${id}/estado`, { activo: active }),

  // Cuenta propia (cualquier rol)
  myProfile: () => http.get<UserDetail>('/users/me'),
  updateMyProfile: (body: UpdateMyProfileRequest) => http.patch<UserDetail>('/users/me', body),
  changePassword: (body: ChangePasswordRequest) => http.patch<void>('/users/me/password', body),
};
