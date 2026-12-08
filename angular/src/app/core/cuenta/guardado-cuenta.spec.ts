import { alEntrar, canastaParaCuenta, fijaDeCuenta, fijaParaCuenta, leerGuardado, unirFavoritos } from './guardado-cuenta';

describe('la canasta y los favoritos en la cuenta', () => {
  const vacio = { canasta: [], predeterminada: [], favoritos: [] };

  it('lo que llega de la API se revisa', () => {
    const g = leerGuardado({
      canasta: [{ id: 'cacho', nombre: 'Cacho', precio: '0.25', cantidad: 300 }, { nombre: '' }, 'x'],
      favoritos: ['Cacho', 'Cacho', 7, 'Rosca'],
    });
    expect(g.canasta).toEqual([{ id: 'cacho', nombre: 'Cacho', precio: 0.25, cantidad: 100 }]);
    expect(g.predeterminada).toEqual([]);
    expect(g.favoritos).toEqual(['Cacho', 'Rosca']);
    expect(leerGuardado(null)).toEqual(vacio);
  });

  it('la canasta va con centavos y la predeterminada sin precio', () => {
    expect(canastaParaCuenta([['cacho', { nombre: 'Cacho', precio: 0.1 + 0.2, cantidad: 3 }]]))
      .toEqual([{ id: 'cacho', nombre: 'Cacho', precio: 0.3, cantidad: 3 }]);
    const fija = fijaParaCuenta([{ nombre: 'Cacho', cantidad: 2 }]);
    expect(fija[0].precio).toBe(0);
    expect(fijaDeCuenta(fija)).toEqual([{ nombre: 'Cacho', cantidad: 2 }]);
  });

  it('los favoritos se juntan sin repetir, primero los de la cuenta', () => {
    expect(unirFavoritos(['Rosca', 'Cacho'], ['Cacho', 'Pan de yuca'])).toEqual(['Rosca', 'Cacho', 'Pan de yuca']);
  });

  it('al entrar: la canasta de aquí manda; vacía, se trae la de la cuenta', () => {
    const cuenta = { ...vacio, canasta: [{ id: 'cacho', nombre: 'Cacho', precio: 0.25, cantidad: 2 }] };
    expect(alEntrar(cuenta, { canasta: [], fija: [], favoritos: [] }).traerCanasta).toBe(true);
    expect(alEntrar(cuenta, { canasta: [['rosca', { nombre: 'Rosca', precio: 0.3, cantidad: 1 }]], fija: [], favoritos: [] }).traerCanasta).toBe(false);
  });

  it('al entrar: la predeterminada de la cuenta manda; sin ella, queda la de aquí', () => {
    const aqui = [{ nombre: 'Rosca', cantidad: 1 }];
    expect(alEntrar(vacio, { canasta: [], fija: aqui, favoritos: [] }).fija).toEqual(aqui);
    const cuenta = { ...vacio, predeterminada: fijaParaCuenta([{ nombre: 'Cacho', cantidad: 4 }]) };
    expect(alEntrar(cuenta, { canasta: [], fija: aqui, favoritos: [] }).fija).toEqual([{ nombre: 'Cacho', cantidad: 4 }]);
  });
});
