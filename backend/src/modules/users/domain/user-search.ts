import { ADMIN_NAME } from './public-user';

// Una palabra de la búsqueda; includesAdmin indica que también encuentra al ADMIN por su rótulo.
export type SearchTerm = { text: string; includesAdmin: boolean };

// Búsqueda del listado de usuarios: cada palabra debe aparecer en el email, el nombre o el apellido,
// sin distinguir mayúsculas. Separar por palabras permite encontrar "Ana Pérez" aunque nombre y
// apellido sean campos distintos.
export function searchTerms(text: string | undefined): string[] {
  const words = (text ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  return [...new Set(words)];
}

// El ADMIN no tiene perfil y se muestra como "Administrador": la búsqueda también lo encuentra así.
export function matchesAdminName(term: string): boolean {
  return ADMIN_NAME.toLowerCase().includes(term.toLowerCase());
}
