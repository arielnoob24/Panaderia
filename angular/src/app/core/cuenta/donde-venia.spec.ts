import { destinoAlEntrar, motivoDeEntrar, recordarPedida, recordarSitio } from './donde-venia';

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

describe('motivoDeEntrar', () => {
  it('dice por qué se pide entrar según la página pedida', () => {
    expect(motivoDeEntrar('/cuenta/pedidos')).toBe('Inicia sesión para ver tus pedidos.');
    expect(motivoDeEntrar('/confirmar')).toBe('Inicia sesión para confirmar tu pedido.');
    expect(motivoDeEntrar('/admin/kardex')).toContain('panel');
    expect(motivoDeEntrar(null)).toBe('');
    expect(motivoDeEntrar('/nosotros')).toBe('');
  });
});
