import type {
  AppointmentResponse,
  DentistAdminResponse,
  DentistPublicResponse,
  OdontogramaResponse,
  Page,
  ServiceResponse,
  UserDetail,
  UserResponse,
} from '@/api/types';

// Datos de prueba con valores por defecto sensatos. Cada test sobreescribe lo que le importa.

// Respuesta de un listado paginado. Sin cambios, todos los elementos caben en la primera página.
export function paginaDe<T>(items: T[], cambios: Partial<Omit<Page<T>, 'items'>> = {}): Page<T> {
  const limit = cambios.limit ?? 10;
  const total = cambios.total ?? items.length;
  return { items, total, page: 1, limit, totalPages: Math.ceil(total / limit), ...cambios };
}

export function usuarioDePrueba(overrides: Partial<UserResponse> = {}): UserResponse {
  return {
    id: 'u1',
    email: 'ana@mail.com',
    role: 'PACIENTE',
    activo: true,
    createdAt: '2026-10-14T00:00:00.000Z',
    nombre: 'Ana Pérez',
    patientId: 'p1',
    ...overrides,
  };
}

export function usuarioDetalleDePrueba(overrides: Partial<UserDetail> = {}): UserDetail {
  return {
    ...usuarioDePrueba(),
    paciente: { nombre: 'Ana', apellido: 'Pérez', telefono: null },
    odontologo: null,
    ...overrides,
  };
}

export function servicioDePrueba(overrides: Partial<ServiceResponse> = {}): ServiceResponse {
  return {
    id: 's1',
    nombre: 'Limpieza dental',
    descripcion: 'Eliminación de placa y sarro.',
    duracionMin: 45,
    precioReferencial: 150,
    activo: true,
    ...overrides,
  };
}

export function odontologoAdminDePrueba(
  overrides: Partial<DentistAdminResponse> = {},
): DentistAdminResponse {
  return {
    id: 'd1',
    userId: 'u9',
    email: 'laura@clinica.com',
    cuentaActiva: true,
    nombre: 'Dra. Laura Gómez',
    especialidad: 'Odontología general',
    activo: true,
    servicios: [{ id: 's1', nombre: 'Limpieza dental', duracionMin: 30, activo: true }],
    ...overrides,
  };
}

export function odontologoPublicoDePrueba(
  overrides: Partial<DentistPublicResponse> = {},
): DentistPublicResponse {
  return {
    id: 'd1',
    nombre: 'Dra. Laura Gómez',
    especialidad: 'Odontología general',
    servicios: [{ id: 's1', nombre: 'Limpieza dental', duracionMin: 30 }],
    ...overrides,
  };
}

export function odontogramaDePrueba(
  overrides: Partial<OdontogramaResponse> = {},
): OdontogramaResponse {
  return {
    id: 'o1',
    appointmentId: 'c1',
    fecha: '2026-11-10T13:00:00.000Z',
    odontologo: { id: 'd1', nombre: 'Dra. Laura Gómez' },
    hallazgos: [],
    actualizadoEn: '2026-11-10T13:20:00.000Z',
    ...overrides,
  };
}

export function citaDePrueba(overrides: Partial<AppointmentResponse> = {}): AppointmentResponse {
  return {
    id: 'c1',
    horaInicio: '2026-11-10T13:00:00.000Z',
    horaFin: '2026-11-10T13:30:00.000Z',
    estado: 'PENDIENTE',
    createdAt: '2026-11-09T12:00:00.000Z',
    servicio: { id: 's1', nombre: 'Limpieza dental', duracionMin: 30 },
    odontologo: { id: 'd1', nombre: 'Dra. Laura Gómez', especialidad: 'Odontología general' },
    paciente: { id: 'p1', nombre: 'Ana', apellido: 'Pérez', telefono: null },
    observacion: null,
    ...overrides,
  };
}
