import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { PedidoGuardado, pedidosGuardados } from '../almacenamiento/historial';
import { FalloApi, pedirApi } from '../api';
import { Entrega, Factura, ParLinea } from './pedido';

// ---- Los pedidos en la base ----------------------------------------------------
// Como frontend/src/servicios/pedidos.js: pagar registra el pedido por la API
// (POST /pedidos) y Mis pedidos los lee de ahí (GET /pedidos). La página manda
// solo lo elegido y lo escrito; los precios, el total y el número los pone la
// base.

// La base puede tardar más que el catálogo: hace cinco cosas en una.
const ESPERA_PEDIDO = 10000;

export interface DatosPedido {
  lineas: ParLinea[];
  entrega: Entrega;
  factura: Factura;
  metodo: 'efectivo' | 'tarjeta';
  numeroTarjeta: string;
  clave: string | null;
}

// De la tarjeta, solo sus cuatro últimos dígitos. "clave" es la del intento
// de pagar: si se pulsa otra vez, la base devuelve el pedido que ya hizo.
const pedidoParaApi = (d: DatosPedido) => ({
  clave: d.clave,
  lineas: d.lineas.map(([, l]) => ({ nombre: l.nombre, cantidad: l.cantidad })),
  modo: d.entrega.modo === 'domicilio' ? 'domicilio' : 'retiro',
  // Para retirar no hay dirección: se mandaba la que quedó escrita.
  ...(d.entrega.modo === 'domicilio'
    ? { direccion: d.entrega.direccion, piso: d.entrega.piso, referencia: d.entrega.referencia }
    : { direccion: '', piso: '', referencia: '' }),
  notas: d.entrega.notas,
  metodo: d.metodo,
  ultimos: d.metodo === 'tarjeta' ? String(d.numeroTarjeta).replace(/\D/g, '').slice(-4) : '',
  factura: d.factura.aOtro
    ? { aOtro: true, nombre: d.factura.nombre, ident: d.factura.ident, correo: d.factura.correo, direccion: d.factura.direccion }
    : { aOtro: false },
});

// Por qué no se registró, dicho para quien paga.
function textoDelFallo(e: FalloApi): string {
  if (e.estado === 400) return e.message;
  if (e.estado === 401) return 'Tu sesión caducó. Vuelve a iniciar sesión para pagar; tu canasta se queda como está.';
  if (e.estado === 500) return 'No pudimos registrar tu pedido en este momento. No se cobró nada; inténtalo otra vez.';
  return 'No pudimos confirmar tu pedido: la conexión falló. Vuelve a pulsar el botón; si ya había quedado registrado, no se hará dos veces.';
}

// Lo que contesta la base al registrar: el registro de siempre.
export interface PedidoRegistrado extends PedidoGuardado {
  lineas: { nombre: string; precio: number; cantidad: number }[];
}

// Los de una cuenta: los que llevan su correo y los de antes (sin correo).
const deLaCuenta = (pedidos: PedidoGuardado[], correo: string) => {
  const suyo = correo.toLowerCase();
  return pedidos.filter((p) => !p.correo || String(p.correo).toLowerCase() === suyo);
};

@Injectable({ providedIn: 'root' })
export class PedidosService {
  private readonly http = inject(HttpClient);

  /** { pedido } si se registró, o { error } con el texto para la pantalla. */
  async registrar(d: DatosPedido): Promise<{ pedido: PedidoRegistrado } | { error: string }> {
    try {
      return { pedido: await pedirApi<PedidoRegistrado>(this.http, '/pedidos', { metodo: 'POST', cuerpo: pedidoParaApi(d), espera: ESPERA_PEDIDO }) };
    } catch (e) {
      return { error: textoDelFallo(e as FalloApi) };
    }
  }

  // Los de la cuenta, el más nuevo primero: los de la base más los que solo
  // están en este navegador. Si la API no contesta, solo los de aquí.
  async deLaCuenta(correo: string): Promise<PedidoGuardado[]> {
    const locales = deLaCuenta(await pedidosGuardados(), correo);
    let enBase: PedidoGuardado[];
    try {
      enBase = (await pedirApi<{ pedidos?: PedidoGuardado[] }>(this.http, '/pedidos')).pedidos || [];
    } catch {
      return locales;
    }
    const yaEstan = new Set(enBase.map((p) => p.numero));
    return [...enBase, ...locales.filter((p) => !yaEstan.has(p.numero))]
      .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  }
}
