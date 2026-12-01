import { mapPage, offsetOf, paginate, toPage } from './page';

describe('offsetOf', () => {
  it('la primera página empieza en la primera fila', () => {
    const offset = offsetOf({ page: 1, limit: 10 });

    expect(offset).toBe(0);
  });

  it('la tercera página de 10 empieza después de las primeras 20 filas', () => {
    const offset = offsetOf({ page: 3, limit: 10 });

    expect(offset).toBe(20);
  });
});

describe('toPage', () => {
  it('redondea hacia arriba el total de páginas cuando la última queda incompleta', () => {
    const page = toPage(['a', 'b'], 23, { page: 3, limit: 10 });

    expect(page).toEqual({ items: ['a', 'b'], total: 23, page: 3, limit: 10, totalPages: 3 });
  });

  it('no agrega una página de más cuando el total es múltiplo del límite', () => {
    const page = toPage(['a'], 20, { page: 2, limit: 10 });

    expect(page.totalPages).toBe(2);
  });

  it('sin resultados no hay páginas', () => {
    const page = toPage([], 0, { page: 1, limit: 10 });

    expect(page).toEqual({ items: [], total: 0, page: 1, limit: 10, totalPages: 0 });
  });
});

describe('paginate', () => {
  const numbers = Array.from({ length: 25 }, (_, i) => i + 1);

  it('devuelve solo los elementos de la página pedida y el total de la lista', () => {
    const page = paginate(numbers, { page: 2, limit: 10 });

    expect(page).toEqual({
      items: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
      total: 25,
      page: 2,
      limit: 10,
      totalPages: 3,
    });
  });

  it('la última página trae solo los elementos que quedan', () => {
    const page = paginate(numbers, { page: 3, limit: 10 });

    expect(page.items).toEqual([21, 22, 23, 24, 25]);
  });

  it('una página posterior a la última llega vacía pero conserva el total', () => {
    const page = paginate(numbers, { page: 4, limit: 10 });

    expect(page).toEqual({ items: [], total: 25, page: 4, limit: 10, totalPages: 3 });
  });
});

describe('mapPage', () => {
  it('transforma cada elemento y conserva los datos de la paginación', () => {
    const page = toPage([1, 2], 12, { page: 2, limit: 10 });

    const result = mapPage(page, (n) => `cita ${n}`);

    expect(result).toEqual({
      items: ['cita 1', 'cita 2'],
      total: 12,
      page: 2,
      limit: 10,
      totalPages: 2,
    });
  });
});
