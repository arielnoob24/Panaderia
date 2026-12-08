import { aNumero, numero } from './admin';

// ---- Cuentas del inventario que el panel hace antes de ir a la API ---------------------
// Solo para avisar a tiempo: la base vuelve a revisar todo (precios, unidades,
// existencias) y su mensaje es el que vale.

/** Precio sin IVA por unidad de compra: mayor que 0 y menor que 10000, hasta 4 decimales. */
export const precioBueno = (t: string): boolean => /^\d{1,4}([.,]\d{1,4})?$/.test(t.trim()) && aNumero(t) > 0;

/** Cantidad de una orden o de una recepción: mayor que 0, hasta 2 decimales. */
export const cantidadBuena = (t: string): boolean => /^\d{1,6}([.,]\d{1,2})?$/.test(t.trim()) && aNumero(t) > 0;

/** Cantidad de una receta, en la unidad de producción: mayor que 0, hasta 3 decimales. */
export const cantidadRecetaBuena = (t: string): boolean =>
  /^\d{1,7}([.,]\d{1,3})?$/.test(t.trim()) && aNumero(t) > 0 && aNumero(t) <= 1000000;

/** Días de crédito de un proveedor: 0 (contado) a 365. */
export const diasCreditoBuenos = (t: string): boolean => /^\d{1,3}$/.test(t.trim()) && Number(t) <= 365;

/** "Contado" o "Crédito a 30 días". */
export const condiciones = (dias: number): string => (Number(dias) > 0 ? `Crédito a ${dias} ${Number(dias) === 1 ? 'día' : 'días'}` : 'Contado');

/** La clase del distintivo de estado (admin-estado) de una orden de compra o de pago. */
export function claseEstado(estado: string): string {
  if (estado === 'Cancelada' || estado === 'Anulada') return 'is-cancelado';
  if (estado === 'Recibida totalmente' || estado === 'Pagado') return 'is-entregado';
  if (estado === 'Borrador' || estado === 'Pendiente' || estado === 'Abierta') return 'is-abierto';
  return 'is-espera';
}

export interface LineaReceta { material: string; nombre: string; cantidad: number; unidad: string; hay: number; minimo: number; }
export interface Consumo extends LineaReceta { necesita: number; queda: number; falta: number; bajoMinimo: boolean; }

/**
 * Lo que una tanda de "unidades" sacaría de cada material de la receta: lo
 * que necesita, lo que quedaría, lo que falta (si no alcanza) y si quedaría
 * bajo el mínimo. Las cantidades van en la unidad de producción.
 */
export function consumoDeTanda(receta: LineaReceta[], unidades: number): Consumo[] {
  const n = Number.isFinite(unidades) && unidades > 0 ? unidades : 0;
  return receta.map((l) => {
    const necesita = redondear(Number(l.cantidad) * n);
    const queda = redondear(Number(l.hay) - necesita);
    return { ...l, necesita, queda, falta: queda < 0 ? -queda : 0, bajoMinimo: queda >= 0 && queda < Number(l.minimo) };
  });
}

const redondear = (x: number) => Math.round(x * 1000) / 1000;

/** El factor que pone la base cuando la unidad de compra es de la misma base que la de producción. */
export interface Unidad { codigo: string; abreviatura: string; nombre: string; base: string | null; baseCodigo: string | null; contenido: number; }
export function factorSolo(unidades: Unidad[], compra: string, produccion: string): number | null {
  if (compra === produccion) return 1;
  const u = unidades.find((x) => x.codigo === compra);
  return u && u.baseCodigo === produccion ? Number(u.contenido) : null;
}

/** Los parámetros del kárdex que van en la URL: solo los que tienen algo. */
export function consultaKardex(filtros: Record<string, string>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(filtros)) if (v.trim()) q.set(k, v.trim());
  const s = q.toString();
  return s ? `?${s}` : '';
}

/** Un costo unitario, con los decimales que hagan falta (hasta 6): 0.0009 -> "$0.0009", 45 -> "$45.00". */
export function costo(n: unknown): string {
  const x = Number(n);
  const corto = x.toFixed(6).replace(/0+$/, '');
  return '$' + ((corto.split('.')[1] ?? '').length > 2 ? corto : x.toFixed(2));
}

/**
 * Un valor que puede ser negativo (una salida del kárdex): -3.6 -> "-$3.60".
 * Con hasta 4 decimales cuando los tiene (-0.3045 -> "-$0.3045"): la base da
 * cada movimiento con 4, y así las filas de una tanda suman lo que costó.
 */
export function conSigno(n: unknown): string {
  const x = Math.abs(Number(n));
  const corto = x.toFixed(4).replace(/0+$/, '');
  const decimales = Math.max(2, (corto.split('.')[1] ?? '').length);
  return (Number(n) < 0 ? '-' : '') + '$' + x.toFixed(decimales);
}

// ---- Palabras para quien lleva la panadería --------------------------------------------
// Las unidades de compra tienen abreviaturas cortas (saco, paca12, bot20) que
// sirven en una tabla pero no en una frase: aquí se dicen enteras y en plural.
const UNIDADES: Record<string, [string, string]> = {
  u: ['unidad', 'unidades'], qq: ['quintal', 'quintales'], saco: ['saco', 'sacos'],
  cubeta: ['cubeta de 30', 'cubetas de 30'], paca12: ['paca de 12', 'pacas de 12'], paca6: ['paca de 6', 'pacas de 6'],
  paq500: ['paquete de 500 g', 'paquetes de 500 g'], bot20: ['botellón de 20 L', 'botellones de 20 L'],
};

/** "4 sacos", "1 paca de 12", "250 g": la cantidad con su unidad bien dicha. */
export function cant(n: unknown, unidad: string): string {
  const x = Number(n);
  const nombres = UNIDADES[unidad];
  return `${numero(x)} ${nombres ? nombres[Math.abs(x) === 1 ? 0 : 1] : unidad}`;
}

// Los métodos de costeo dicen de qué lote sale primero el insumo.
const METODOS: Record<string, string> = {
  FEFO: 'Sale primero lo que caduca antes', FIFO: 'Sale primero lo que entró antes',
  LIFO: 'Sale primero lo último que entró', PROM: 'Al costo promedio',
};

/** El método en palabras (FEFO -> "Sale primero lo que caduca antes"). */
export const metodoTexto = (sigla: string): string => METODOS[sigla] ?? sigla;

// ---- Los códigos y los costos en palabras ----------------------------------------------
// La base numera todo con un prefijo y siete cifras (OCO0000012, ORP0000003).
// Quien lleva la panadería no tiene por qué saber qué es OCO: se dice
// "Orden de compra n.º 12". El código tal cual queda en el title para buscarlo.
const DOCUMENTOS: Record<string, string> = {
  OCO: 'Orden de compra', ORP: 'Tanda', AJU: 'Ajuste', LMA: 'Lote', RCP: 'Recepción', OPA: 'Orden de pago',
  PAG: 'Pago', ABO: 'Abono', FAC: 'Factura', ASI: 'Asiento', NOM: 'Nómina', PED: 'Pedido', APR: 'Ajuste de producto',
};
/** "OCO0000012" -> "Orden de compra n.º 12"; lo que no es un código, tal cual. */
export function documentoClaro(codigo: string | null | undefined): string {
  const c = String(codigo ?? '').trim();
  const m = /^([A-Z]{3})0*(\d+)$/.exec(c);
  if (!m || !DOCUMENTOS[m[1]]) return c;
  return `${DOCUMENTOS[m[1]]} n.º ${m[2]}`;
}

/**
 * El costo de un insumo en la unidad en que se piensa: en gramos sale
 * $0.0009 el gramo, que no se lee; se dice "$0.90 el kg". Igual con ml
 * ("el litro"). Lo que va por unidad, "c/u".
 */
export function costoClaro(n: unknown, unidad: string): string {
  if (n === null || n === undefined || n === '') return '—';
  const x = Number(n);
  if (unidad === 'g') return `${dinero2(x * 1000)} el kg`;
  if (unidad === 'ml') return `${dinero2(x * 1000)} el litro`;
  if (unidad === 'u') return `${costo(x)} c/u`;
  return `${costo(x)} por ${unidad}`;
}
const dinero2 = (x: number) => '$' + (Math.abs(x) < 0.01 && x !== 0 ? x.toFixed(4) : x.toFixed(2));

/** "OCO0000009" -> "n.º 9", para decirlo dentro de una frase ("la orden n.º 9"). */
export function numeroDe(codigo: string | null | undefined): string {
  const m = /^[A-Z]{3}0*(\d+)$/.exec(String(codigo ?? '').trim());
  return m ? `n.º ${m[1]}` : String(codigo ?? '');
}
