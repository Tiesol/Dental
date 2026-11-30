import { coincideConNombreAdmin, terminosDeBusqueda } from './user-search';

describe('terminosDeBusqueda', () => {
  it.each([undefined, '', '   '])('sin texto no filtra (%p)', (texto) => {
    const terminos = terminosDeBusqueda(texto);

    expect(terminos).toEqual([]);
  });

  it('separa las palabras para encontrar a "Ana Pérez" aunque nombre y apellido estén aparte', () => {
    const terminos = terminosDeBusqueda('  Ana   Pérez ');

    expect(terminos).toEqual(['ana', 'pérez']);
  });

  it('no repite una palabra escrita dos veces', () => {
    const terminos = terminosDeBusqueda('ana ANA');

    expect(terminos).toEqual(['ana']);
  });
});

describe('coincideConNombreAdmin', () => {
  it('encuentra al ADMIN por el nombre con el que se muestra, aunque no tenga perfil', () => {
    expect(coincideConNombreAdmin('admin')).toBe(true);
  });

  it('una palabra que no es parte de "Administrador" no lo encuentra', () => {
    expect(coincideConNombreAdmin('ana')).toBe(false);
  });
});
