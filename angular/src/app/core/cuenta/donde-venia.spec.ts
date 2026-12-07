import { destinoAlEntrar, recordarPedida, recordarSitio } from './donde-venia';

// Adónde se va al terminar de entrar.
describe('destinoAlEntrar', () => {
  it('vuelve a la página desde la que se fue a entrar', () => {
    recordarSitio('/tienda');
    recordarSitio('/cuenta/entrar');
    expect(destinoAlEntrar()).toBe('/tienda');
  });

  it('la página que obligó a entrar manda, y se usa una sola vez', () => {
    recordarSitio('/');
    recordarPedida('/cuenta/pedidos');
    expect(destinoAlEntrar()).toBe('/cuenta/pedidos');
    expect(destinoAlEntrar()).toBe('/');
  });

  it('ir a otra página de fuera olvida la que se había pedido', () => {
    recordarPedida('/admin/kardex');
    recordarSitio('/nosotros');
    expect(destinoAlEntrar()).toBe('/nosotros');
  });
});
