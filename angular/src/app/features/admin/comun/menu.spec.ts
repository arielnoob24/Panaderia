import { SECCIONES } from '../../../core/admin/panel.service';
import { MENU, estadoBodega, estadoCompras, estadoInventario, estadoPagos, estadoPedidos } from './menu';

describe('La tarjeta de secciones', () => {
  it('cada sección tiene su línea y su ícono', () => {
    for (const s of SECCIONES) {
      expect(MENU[s.id]?.que.length, s.id).toBeGreaterThan(0);
      expect(MENU[s.id]?.icono, s.id).toMatch(/^M/);
    }
  });

  it('Pedidos cuenta los que no están entregados ni cancelados', () => {
    const p = (estado: string) => ({ estado });
    expect(estadoPedidos({ pedidos: [p('Pendiente de pago'), p('Pagado'), p('Entregado'), p('Cancelado')] }))
      .toEqual({ texto: '2 por entregar', tono: 'atento' });
    expect(estadoPedidos({ pedidos: [p('Entregado')] })).toBeNull();
  });

  it('Inventario cuenta los insumos bajo el mínimo, en singular o plural', () => {
    expect(estadoInventario({ materiales: [{ bajoMinimo: true }, { bajoMinimo: false }] }))
      .toEqual({ texto: '1 insumo bajo el mínimo', tono: 'mal' });
    expect(estadoInventario({ materiales: [{ bajoMinimo: true }, { bajoMinimo: true }] })?.texto).toBe('2 insumos bajo el mínimo');
    expect(estadoInventario({ materiales: [] })).toBeNull();
  });

  it('Compras cuenta las órdenes con una recepción pendiente', () => {
    expect(estadoCompras({ ordenes: [{ pendiente: 'RCP0000003' }, { pendiente: 'RCP0000004' }, { pendiente: null }, {}] }))
      .toEqual({ texto: '2 órdenes por recibir', tono: 'atento' });
    expect(estadoCompras({ ordenes: [{ pendiente: 'RCP0000001' }] })?.texto).toBe('1 orden por recibir');
    expect(estadoCompras({ ordenes: [{ pendiente: null }] })).toBeNull();
  });

  it('Bodega cuenta las entregas por recibir', () => {
    expect(estadoBodega({ pendientes: [{}] })).toEqual({ texto: '1 entrega por recibir', tono: 'atento' });
    expect(estadoBodega({ pendientes: [] })).toBeNull();
  });

  it('Pagos: vencidas, luego por vencer en 7 días, luego por pagar; si no, al día', () => {
    const hoy = new Date('2026-12-07T12:00:00');
    const o = (saldo: number, vence: string, vencida = false) => ({ saldo, vence, vencida });
    expect(estadoPagos({ ordenes: [] }, hoy)).toEqual({ texto: 'Al día', tono: 'bien' });
    expect(estadoPagos({ ordenes: [o(0, '2026-12-01', true)] }, hoy).texto).toBe('Al día');
    expect(estadoPagos({ ordenes: [o(10, '2027-01-30')] }, hoy)).toEqual({ texto: '1 por pagar', tono: 'atento' });
    expect(estadoPagos({ ordenes: [o(10, '2026-12-10'), o(5, '2027-01-30')] }, hoy)).toEqual({ texto: '1 por vencer', tono: 'mal' });
    expect(estadoPagos({ ordenes: [o(10, '2026-12-01', true), o(5, '2026-12-10')] }, hoy)).toEqual({ texto: '1 vencida', tono: 'mal' });
  });
});
