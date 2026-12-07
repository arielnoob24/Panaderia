import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { pedirApi } from '../../../core/api';

// ---- La tarjeta de secciones del panel --------------------------------------------------
// Cada fila dice qué se hace en la sección (una línea corta), lleva un ícono
// sencillo y, cuando hay algo que decir, una línea de estado en color (como
// el "Abierto" o "Cerrado" de un mapa). Los estados salen de rutas que el
// panel ya usa, y solo si el rol tiene el permiso de esa sección.

/** Lo que se hace en cada sección, en pocas palabras, y su ícono (trazos de un SVG de 24 × 24). */
export const MENU: Record<string, { que: string; icono: string }> = {
  resumen: { que: 'Cómo va el día y el mes', icono: 'M5 20v-8M12 20V5M19 20v-5M3 20h18' },
  pedidos: { que: 'Atender y entregar pedidos', icono: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6' },
  productos: { que: 'Precios y disponibilidad', icono: 'M4 19v-7a8 6 0 0 1 16 0v7zM9 12v3M15 12v3' },
  facturas: { que: 'Facturas de cada venta', icono: 'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5' },
  insumos: { que: 'Lo que se compra para hornear', icono: 'M9 4h6l-1 3c3 2 5 5 5 8a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5c0-3 2-6 5-8z' },
  recetas: { que: 'Qué lleva cada producto', icono: 'M5 5a2 2 0 0 1 2-2h11v15H7a2 2 0 0 0-2 2zM5 20a2 2 0 0 0 2 1h11v-3M9 8h5' },
  produccion: { que: 'Registrar lo que sale del horno', icono: 'M12 3c3 4 5 6 5 10a5 5 0 0 1-10 0c0-2 1-4 2-5 0 2 1 3 2 3 0-3 0-5 1-8z' },
  inventario: { que: 'Lo que hay de cada cosa', icono: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8' },
  kardex: { que: 'Entradas y salidas de cada insumo', icono: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01' },
  ajustes: { que: 'Mermas y correcciones', icono: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4' },
  compras: { que: 'Pedir a los proveedores', icono: 'M3 4h2l2.5 11h10L20 7H6.2M9 20h.01M17 20h.01' },
  bodega: { que: 'Recibir lo que llega', icono: 'M3 6h11v10H3zM14 10h4l3 3v3h-7M6 18.5a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M16 18.5a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0' },
  pagos: { que: 'Pagar a los proveedores', icono: 'M3 7h18v10H3zM10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M6 10v4M18 10v4' },
  contabilidad: { que: 'Asientos y saldos de las cuentas', icono: 'M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01' },
  equipo: { que: 'Empleados y quién entra al panel', icono: 'M6 8a3 3 0 1 0 6 0 3 3 0 1 0-6 0M3 20a6 6 0 0 1 12 0M16 5.5a2.5 2.5 0 0 1 0 5M21 20a5 5 0 0 0-3.5-4.8' },
  nomina: { que: 'Sueldos del mes', icono: 'M4 6h16v13H4zM4 10h16M8 3v4M16 3v4' },
};

export type Tono = 'bien' | 'atento' | 'mal';
export interface Estado { texto: string; tono: Tono; }

const veces = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

// ---- Cada estado sale de la misma respuesta que usa su sección ----------------------------

/** Pedidos: los que no están entregados ni cancelados (la misma cuenta que el Resumen). */
export function estadoPedidos(d: { pedidos: { estado: string }[] }): Estado | null {
  const n = d.pedidos.filter((p) => p.estado !== 'Entregado' && p.estado !== 'Cancelado').length;
  return n ? { texto: `${n} por entregar`, tono: 'atento' } : null;
}

/** Inventario: los insumos que quedaron bajo su mínimo. */
export function estadoInventario(d: { materiales: { bajoMinimo: boolean }[] }): Estado | null {
  const n = d.materiales.filter((m) => m.bajoMinimo).length;
  return n ? { texto: `${veces(n, 'insumo', 'insumos')} bajo el mínimo`, tono: 'mal' } : null;
}

/** Compras: las órdenes con una recepción pendiente en Bodega (aprobadas y sin llegar, o con lo que falta). */
export function estadoCompras(d: { ordenes: { pendiente?: string | null }[] }): Estado | null {
  const n = d.ordenes.filter((o) => o.pendiente).length;
  return n ? { texto: `${veces(n, 'orden', 'órdenes')} por recibir`, tono: 'atento' } : null;
}

/** Bodega: las entregas que esperan a que alguien las reciba. */
export function estadoBodega(d: { pendientes: unknown[] }): Estado | null {
  const n = d.pendientes.length;
  return n ? { texto: `${veces(n, 'entrega', 'entregas')} por recibir`, tono: 'atento' } : null;
}

/**
 * Pagos: lo vencido primero, luego lo que vence en 7 días; si no, lo que hay
 * por pagar; y si no hay nada, "Al día".
 */
export function estadoPagos(d: { ordenes: { saldo: number; vencida: boolean; vence: string }[] }, hoy = new Date()): Estado {
  const debe = d.ordenes.filter((o) => Number(o.saldo) > 0);
  const vencidas = debe.filter((o) => o.vencida).length;
  if (vencidas) return { texto: `${veces(vencidas, 'vencida', 'vencidas')}`, tono: 'mal' };
  const limite = new Date(hoy); limite.setDate(limite.getDate() + 7);
  const pronto = debe.filter((o) => new Date(o.vence) <= limite).length;
  if (pronto) return { texto: `${pronto} por vencer`, tono: 'mal' };
  if (debe.length) return { texto: `${debe.length} por pagar`, tono: 'atento' };
  return { texto: 'Al día', tono: 'bien' };
}

// Qué ruta da el estado de cada sección y cómo se lee.
const FUENTES: Record<string, { ruta: string; leer: (d: never) => Estado | null }> = {
  pedidos: { ruta: '/admin/pedidos', leer: estadoPedidos },
  inventario: { ruta: '/admin/inventario', leer: estadoInventario },
  compras: { ruta: '/admin/ordenes', leer: estadoCompras },
  bodega: { ruta: '/admin/recepciones', leer: estadoBodega },
  pagos: { ruta: '/admin/pagos', leer: (d: Parameters<typeof estadoPagos>[0]) => estadoPagos(d) },
};

/** Los estados de la tarjeta. Se piden al abrir el panel y al cambiar de sección; un fallo solo deja la fila sin estado. */
@Injectable()
export class EstadosPanel {
  private readonly http = inject(HttpClient);
  readonly estados = signal<Record<string, Estado | null>>({});
  private vuelta = 0;

  async cargar(secciones: readonly string[]): Promise<void> {
    const esta = ++this.vuelta;
    const ids = secciones.filter((id) => FUENTES[id]);
    const leidos = await Promise.all(ids.map(async (id) => {
      try { return [id, FUENTES[id].leer(await pedirApi(this.http, FUENTES[id].ruta, { espera: 8000 }))] as const; }
      catch { return [id, null] as const; }
    }));
    // Si mientras tanto se pidió otra vuelta, esta ya no vale.
    if (esta === this.vuelta) this.estados.set(Object.fromEntries(leidos));
  }
}
