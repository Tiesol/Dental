import { NOMBRE_ADMIN } from './public-user';

// Una palabra de la búsqueda; incluyeAdmin indica que también encuentra al ADMIN por su rótulo.
export type TerminoDeBusqueda = { texto: string; incluyeAdmin: boolean };

// Búsqueda del listado de usuarios: cada palabra debe aparecer en el email, el nombre o el apellido,
// sin distinguir mayúsculas. Separar por palabras permite encontrar "Ana Pérez" aunque nombre y
// apellido sean campos distintos.
export function terminosDeBusqueda(texto: string | undefined): string[] {
  const palabras = (texto ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  return [...new Set(palabras)];
}

// El ADMIN no tiene perfil y se muestra como "Administrador": la búsqueda también lo encuentra así.
export function coincideConNombreAdmin(termino: string): boolean {
  return NOMBRE_ADMIN.toLowerCase().includes(termino.toLowerCase());
}
