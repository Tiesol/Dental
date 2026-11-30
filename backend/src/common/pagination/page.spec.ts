import { mapPage, offsetOf, paginate, toPage } from './page';

describe('offsetOf', () => {
  it('la primera página empieza en la primera fila', () => {
    const desplazamiento = offsetOf({ page: 1, limit: 10 });

    expect(desplazamiento).toBe(0);
  });

  it('la tercera página de 10 empieza después de las primeras 20 filas', () => {
    const desplazamiento = offsetOf({ page: 3, limit: 10 });

    expect(desplazamiento).toBe(20);
  });
});

describe('toPage', () => {
  it('redondea hacia arriba el total de páginas cuando la última queda incompleta', () => {
    const pagina = toPage(['a', 'b'], 23, { page: 3, limit: 10 });

    expect(pagina).toEqual({ items: ['a', 'b'], total: 23, page: 3, limit: 10, totalPages: 3 });
  });

  it('no agrega una página de más cuando el total es múltiplo del límite', () => {
    const pagina = toPage(['a'], 20, { page: 2, limit: 10 });

    expect(pagina.totalPages).toBe(2);
  });

  it('sin resultados no hay páginas', () => {
    const pagina = toPage([], 0, { page: 1, limit: 10 });

    expect(pagina).toEqual({ items: [], total: 0, page: 1, limit: 10, totalPages: 0 });
  });
});

describe('paginate', () => {
  const numeros = Array.from({ length: 25 }, (_, i) => i + 1);

  it('devuelve solo los elementos de la página pedida y el total de la lista', () => {
    const pagina = paginate(numeros, { page: 2, limit: 10 });

    expect(pagina).toEqual({
      items: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
      total: 25,
      page: 2,
      limit: 10,
      totalPages: 3,
    });
  });

  it('la última página trae solo los elementos que quedan', () => {
    const pagina = paginate(numeros, { page: 3, limit: 10 });

    expect(pagina.items).toEqual([21, 22, 23, 24, 25]);
  });

  it('una página posterior a la última llega vacía pero conserva el total', () => {
    const pagina = paginate(numeros, { page: 4, limit: 10 });

    expect(pagina).toEqual({ items: [], total: 25, page: 4, limit: 10, totalPages: 3 });
  });
});

describe('mapPage', () => {
  it('transforma cada elemento y conserva los datos de la paginación', () => {
    const pagina = toPage([1, 2], 12, { page: 2, limit: 10 });

    const resultado = mapPage(pagina, (n) => `cita ${n}`);

    expect(resultado).toEqual({
      items: ['cita 1', 'cita 2'],
      total: 12,
      page: 2,
      limit: 10,
      totalPages: 2,
    });
  });
});
