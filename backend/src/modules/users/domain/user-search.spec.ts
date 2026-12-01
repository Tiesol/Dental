import { matchesAdminName, searchTerms } from './user-search';

describe('searchTerms', () => {
  it.each([undefined, '', '   '])('sin texto no filtra (%p)', (text) => {
    const terms = searchTerms(text);

    expect(terms).toEqual([]);
  });

  it('separa las palabras para encontrar a "Ana Pérez" aunque nombre y apellido estén aparte', () => {
    const terms = searchTerms('  Ana   Pérez ');

    expect(terms).toEqual(['ana', 'pérez']);
  });

  it('no repite una palabra escrita dos veces', () => {
    const terms = searchTerms('ana ANA');

    expect(terms).toEqual(['ana']);
  });
});

describe('matchesAdminName', () => {
  it('encuentra al ADMIN por el nombre con el que se muestra, aunque no tenga perfil', () => {
    expect(matchesAdminName('admin')).toBe(true);
  });

  it('una palabra que no es parte de "Administrador" no lo encuentra', () => {
    expect(matchesAdminName('ana')).toBe(false);
  });
});
