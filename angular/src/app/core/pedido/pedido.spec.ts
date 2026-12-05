import { TestBed } from '@angular/core/testing';
import {
  CLAVE_PEDIDO, ENTREGA_VACIA, EstadoPedido, FACTURA_VACIA, MAX_UNIDADES, leerPedidoGuardado, reductor, subtotal, textoBorrado,
  unidades,
} from './pedido';
import { PedidoService } from './pedido.service';

const vacio = (): EstadoPedido => ({ lineas: [], borrado: null, entrega: { ...ENTREGA_VACIA }, factura: { ...FACTURA_VACIA }, cambios: 0 });
const pan = { tipo: 'agregar', id: 'pan-redondo', nombre: 'Pan redondo', precio: 0.25 } as const;

describe('El pedido (reductor)', () => {
  it('agregar suma de uno en uno y cuenta unidades y subtotal', () => {
    let e = reductor(vacio(), pan);
    e = reductor(e, pan);
    expect(e.lineas).toEqual([['pan-redondo', { nombre: 'Pan redondo', precio: 0.25, cantidad: 2 }]]);
    expect(unidades(e.lineas)).toBe(2);
    expect(subtotal(e.lineas)).toBe(0.5);
    expect(e.cambios).toBe(2);
  });

  it('en el tope de cien no cambia nada (ni se vuelve a guardar)', () => {
    const e = reductor(vacio(), { tipo: 'cambiar', id: 'pan-redondo', nombre: 'Pan redondo', precio: 0.25, cantidad: 500 });
    expect(e.lineas[0][1].cantidad).toBe(MAX_UNIDADES);
    expect(reductor(e, pan)).toBe(e);
  });

  it('una cantidad de cero quita la línea, y reponer la devuelve', () => {
    const con = reductor(reductor(vacio(), pan), pan);
    const sin = reductor(con, { tipo: 'cambiar', id: 'pan-redondo', cantidad: 0 });
    expect(sin.lineas).toEqual([]);
    expect(textoBorrado(sin.borrado)).toBe('Quitaste Pan redondo (2 unidades).');
    const vuelta = reductor(sin, { tipo: 'reponer' });
    expect(vuelta.lineas).toEqual(con.lineas);
    expect(vuelta.borrado).toBeNull();
  });

  it('vaciar se puede deshacer; olvidar ya no', () => {
    const con = reductor(vacio(), pan);
    const vacia = reductor(con, { tipo: 'vaciar' });
    expect(textoBorrado(vacia.borrado)).toBe('Vaciaste la canasta (1 producto).');
    const olvidada = reductor(vacia, { tipo: 'olvidar' });
    expect(reductor(olvidada, { tipo: 'reponer' })).toBe(olvidada);
  });
});

describe('Lo guardado en localStorage', () => {
  it('se revisa: líneas sin nombre o con cantidad rara fuera, y recortadas al tope', () => {
    const leido = leerPedidoGuardado({
      lineas: [
        { id: 'pan', nombre: 'Pan', precio: 0.25, cantidad: 3 },
        { id: 'sin-nombre', precio: 1, cantidad: 1 },
        { id: 'raro', nombre: 'Raro', precio: 1, cantidad: 'muchos' },
        { id: 'mucho', nombre: 'Mucho', precio: 1, cantidad: 999 },
      ],
      modo: 'domicilio',
      direccion: 'Av. Principal',
    });
    expect(leido.lineas.map(([id, l]) => [id, l.cantidad])).toEqual([['pan', 3], ['mucho', MAX_UNIDADES]]);
    expect(leido.entrega.modo).toBe('domicilio');
    expect(leido.entrega.direccion).toBe('Av. Principal');
  });

  it('acepta el formato viejo (solo el array) y no se rompe con basura', () => {
    expect(leerPedidoGuardado([{ id: 'pan', nombre: 'Pan', precio: 0.25, cantidad: 1 }]).lineas).toHaveLength(1);
    expect(leerPedidoGuardado('basura').lineas).toEqual([]);
    expect(leerPedidoGuardado(null).lineas).toEqual([]);
  });

  it('PedidoService guarda cada cambio con el formato de React y lo lee al arrancar', () => {
    localStorage.removeItem(CLAVE_PEDIDO);
    const pedido = TestBed.inject(PedidoService);
    pedido.hacer(pan);
    const guardado = JSON.parse(localStorage.getItem(CLAVE_PEDIDO)!);
    expect(guardado.lineas).toEqual([{ id: 'pan-redondo', nombre: 'Pan redondo', precio: 0.25, cantidad: 1 }]);
    expect(guardado.modo).toBe('retiro');
    expect(typeof guardado.guardado).toBe('string');
    expect(pedido.guardadoEn()).not.toBeNull();

    // Otra visita (otro servicio) arranca con lo guardado.
    TestBed.resetTestingModule();
    expect(TestBed.inject(PedidoService).unidades()).toBe(1);
    localStorage.removeItem(CLAVE_PEDIDO);
  });
});
