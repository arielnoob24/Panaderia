import { dinero } from '../catalogo/producto';
import { Entrega, Factura, ParLinea } from './pedido';
import { Tarjeta, tarjetaParaRecibo } from './tarjeta';
import { fallaCorreo } from '../cuenta/reglas-cuenta';

// ---- Las reglas del pago, sin pantalla ----------------------------------------
// Copia de frontend/src/servicios/cobro.js: lo que decide si un pedido se
// puede confirmar y lo que se escribe de él (la factura, la tarjeta, el
// recibo y el correo). Las mismas reglas y los mismos textos. Aquí no se
// toca la página ni el almacenamiento: entra lo que hay y sale un resultado.

// Llevarlo cuesta una tarifa fija; pasar a retirarlo, no.
export const ENVIO = 1.5;
export const envioDe = (modo: Entrega['modo']): number => (modo === 'domicilio' ? ENVIO : 0);
export const telefonoLargo = (n: string): string => `+593 ${String(n || '').replace(/(\d{2})(\d{3})(\d{4})/, '$1 $2 $3')}`;

export interface LineaSuelta { id?: string; nombre: string; precio: number; cantidad: number; }

export function sumasDe(lineas: LineaSuelta[], modo: Entrega['modo']) {
  const subtotal = lineas.reduce((s, l) => s + l.precio * l.cantidad, 0);
  const envio = envioDe(modo);
  return { subtotal, envio, total: subtotal + envio };
}

// La dirección en una línea: calle, piso y referencia.
export const direccionDe = (e: Entrega): string => [e.direccion, e.piso, e.referencia].filter(Boolean).join(' · ');

// ---- Datos para la factura ----
// Cédula o RUC con la misma regla que la base (FN_CEDULA_VALIDA y FN_RUC_VALIDO).
export const CAMPOS_FACTURA: [keyof Factura, string][] = [
  ['nombre', 'el nombre'], ['ident', 'la cédula o el RUC'], ['correo', 'el correo de la factura'],
];

// Los dos primeros dígitos son la provincia, del 01 al 24.
const provinciaValida = (d: string) => Number(d.slice(0, 2)) >= 1 && Number(d.slice(0, 2)) <= 24;

// Cédula: 10 dígitos, provincia, tercer dígito menor que 6 y el décimo es el
// verificador por módulo 10.
export function cedulaValida(d: string): boolean {
  if (!/^\d{10}$/.test(d) || !provinciaValida(d) || Number(d[2]) > 5) return false;
  let suma = 0;
  for (let i = 0; i < 9; i += 1) {
    let n = Number(d[i]) * (i % 2 === 0 ? 2 : 1);
    if (n > 9) n -= 9;
    suma += n;
  }
  return (10 - (suma % 10)) % 10 === Number(d[9]);
}

// RUC: 13 dígitos, provincia y establecimiento distinto de 000.
export function rucValido(d: string): boolean {
  if (!/^\d{13}$/.test(d) || d.endsWith('000') || !provinciaValida(d)) return false;
  const tercero = Number(d[2]);
  if (tercero < 6) return cedulaValida(d.slice(0, 10));
  return tercero === 6 || tercero === 9;
}

// Cuántas letras tiene un nombre: "x" o "1234" no son un nombre.
export const letras = (s: unknown): number => (String(s ?? '').match(/\p{L}/gu) ?? []).length;

export function fallosFactura(f: Factura): Partial<Record<keyof Factura, string>> {
  const fallos: Partial<Record<keyof Factura, string>> = {};
  if (!f.aOtro) return fallos;
  if (!String(f.nombre).trim()) fallos.nombre = 'Escribe a nombre de quién va la factura.';
  else if (letras(f.nombre) < 2) fallos.nombre = 'Escribe el nombre o la razón social completa.';
  const d = String(f.ident).replace(/\D/g, '');
  if (!d) fallos.ident = 'Escribe la cédula o el RUC.';
  else if (d.length !== 10 && d.length !== 13) fallos.ident = 'La cédula tiene 10 dígitos y el RUC 13.';
  else if (!provinciaValida(d)) fallos.ident = 'Los dos primeros dígitos no son de una provincia del Ecuador.';
  else if (d.length === 10 && !cedulaValida(d)) fallos.ident = 'Esta cédula no es válida: revisa los números.';
  else if (d.length === 13 && !rucValido(d)) fallos.ident = 'Este RUC no es válido: revisa los números.';
  // El correo es opcional, pero si se escribe tiene que servir: uno mal
  // escrito se descubría cuando la factura no llegaba.
  const correo = String(f.correo ?? '').trim();
  if (correo) { const mal = fallaCorreo(correo); if (mal) fallos.correo = mal; }
  return fallos;
}

export const facturaTexto = (f: Factura): string => (f.aOtro ? `${f.nombre} · ${String(f.ident).replace(/\D/g, '')}` : 'Consumidor final');

// ---- La tarjeta ----
// Las reglas (Luhn, la marca, el largo, el vencimiento y el CVV) están en
// tarjeta.ts; aquí se usan para los avisos y el recibo.
export { TARJETA_VACIA, fallosTarjeta, grupos4, luhn, mmaa } from './tarjeta';
export type { Tarjeta } from './tarjeta';

export const CAMPOS_TARJETA: [keyof Tarjeta, string][] = [
  ['numero', 'el número'], ['vence', 'el vencimiento'], ['cvv', 'el CVV'], ['titular', 'el titular'],
];

// "el número, el CVV y el titular"
export const enLista = (nombres: string[]): string => (nombres.length < 2 ? nombres.join('')
  : `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`);
const nombresDe = <K>(campos: [K, string][], claves: K[]) => campos.filter(([c]) => claves.includes(c)).map(([, n]) => n);
export const avisoFactura = (claves: (keyof Factura)[]) => `Para la factura, revisa ${enLista(nombresDe(CAMPOS_FACTURA, claves))}.`;
export const avisoTarjeta = (claves: (keyof Tarjeta)[]) => `Revisa ${enLista(nombresDe(CAMPOS_TARJETA, claves))} de la tarjeta.`;

// Lo tecleado en la tarjeta se reescribe con su forma (grupos de cuatro,
// MM/AA) y el cursor vuelve a la misma posición contada en dígitos.
export function reformatear(valor: string, cursor: number | null, agrupar: (d: string) => string) {
  const corte = cursor ?? valor.length;
  const antes = valor.slice(0, corte).replace(/\D/g, '').length;
  const nuevo = agrupar(valor.replace(/\D/g, ''));
  let pos = 0;
  let vistos = 0;
  while (pos < nuevo.length && vistos < antes) {
    if (/\d/.test(nuevo[pos])) vistos += 1;
    pos += 1;
  }
  return { valor: nuevo, cursor: pos };
}

// ---- Lo que se dice en la pantalla de confirmar ----
export const textoEfectivo = (modo: Entrega['modo']) => (modo === 'domicilio'
  ? 'Pagas en efectivo al recibir el pedido en tu puerta.'
  : 'Pagas en efectivo al retirar el pedido en el local.');

export function textoBotonPagar(metodo: 'efectivo' | 'tarjeta', total: number, vacia: boolean): string {
  if (vacia) return 'Tu canasta está vacía';
  return metodo === 'efectivo' ? `Confirmar el pedido · ${dinero(total)}` : `Pagar ${dinero(total)}`;
}

// ---- El pedido aprobado ----
export const detalleDe = (metodo: string, modo: Entrega['modo'], numeroTarjeta = ''): string => {
  // De la tarjeta solo quedan la marca y los 4 últimos: "Visa terminada en 4242".
  if (metodo === 'tarjeta') return tarjetaParaRecibo(numeroTarjeta);
  return modo === 'domicilio' ? 'Efectivo al recibir' : 'Efectivo al retirar';
};

export interface Recibo {
  numero: string;
  fecha: string;
  modo: 'domicilio' | 'retiro';
  direccion: string;
  notas: string;
  metodo: string;
  detalle: string;
  subtotal: number;
  envio: number;
  total: number;
  lineas: Required<LineaSuelta>[];
  factura: string;
  facturaDireccion: string;
  nombre: string;
  correo: string;
  telefono: string;
  envioCorreo?: 'simulado' | 'enviando' | 'enviado' | 'fallo';
}

// Todo lo del pedido aprobado en un solo objeto: el comprobante, el correo y
// el historial salen de aquí, así que dicen lo mismo.
export function armarRecibo(a: {
  lineas: ParLinea[]; entrega: Entrega; factura: Factura; sesion: { nombre: string; correo: string; telefono: string };
  metodo: string; numeroTarjeta: string; numero: string; fecha?: Date;
}): Recibo {
  const sueltas = a.lineas.map(([id, l]) => ({ id, nombre: l.nombre, precio: l.precio, cantidad: l.cantidad }));
  const domicilio = a.entrega.modo === 'domicilio';
  return {
    numero: a.numero,
    fecha: (a.fecha ?? new Date()).toISOString(),
    modo: domicilio ? 'domicilio' : 'retiro',
    direccion: domicilio ? direccionDe(a.entrega) : '',
    notas: domicilio ? a.entrega.notas : '',
    metodo: a.metodo,
    detalle: detalleDe(a.metodo, a.entrega.modo, a.numeroTarjeta),
    ...sumasDe(sueltas, a.entrega.modo),
    lineas: sueltas,
    // La factura se emite cuando el pedido está pagado: con tarjeta, ya; en
    // efectivo, cuando la panadería registra el cobro.
    factura: a.metodo === 'tarjeta' ? facturaTexto(a.factura) : `${facturaTexto(a.factura)} · se emite al pagar`,
    facturaDireccion: a.factura.aOtro ? a.factura.direccion : '',
    nombre: a.sesion.nombre,
    correo: a.sesion.correo,
    telefono: a.sesion.telefono,
  };
}

// Lo que va a IndexedDB: el mismo registro de siempre, con el correo de la
// cuenta (Mis pedidos enseña solo los de la cuenta abierta).
export const reciboParaGuardar = (r: Recibo) => ({
  numero: r.numero,
  correo: r.correo,
  fecha: r.fecha,
  modo: r.modo,
  direccion: r.direccion,
  metodo: r.detalle,
  subtotal: r.subtotal,
  envio: r.envio,
  total: r.total,
  lineas: r.lineas.map(({ id, nombre, precio, cantidad }) => ({ id, nombre, precio, cantidad })),
});

export const textoModo = (modo: string) => (modo === 'domicilio' ? 'A domicilio' : 'Paso retirando por el local');
export const textoEnvio = (envio: number) => (envio ? dinero(envio) : 'Gratis');

// El saludo se escribe una vez y se usa dos: en el comprobante y en el correo.
export const saludoComprobante = (r: Recibo) => `Hola ${String(r.nombre).split(' ')[0]}: tu pedido `
  + `${r.numero} quedó registrado por ${dinero(r.total)}. `
  + `${r.modo === 'domicilio' ? 'Te lo llevamos a ' + r.direccion : 'Pasa a retirarlo por el local'}. `
  + 'Gracias por comprar en El Tradicional.';

export const cuerpoComprobante = (r: Recibo) => [
  saludoComprobante(r),
  '',
  'LO QUE PEDISTE',
  ...r.lineas.map((l) => `  ${l.cantidad} × ${l.nombre} — ${dinero(l.precio * l.cantidad)}`),
  '',
  `Subtotal: ${dinero(r.subtotal)}`,
  `Envío: ${textoEnvio(r.envio)}`,
  `Total: ${dinero(r.total)}`,
  `Pago: ${r.detalle}`,
  `Factura: ${r.factura}`,
  ...(r.facturaDireccion ? [`Dirección de la factura: ${r.facturaDireccion}`] : []),
  `Entrega: ${r.modo === 'domicilio' ? 'A domicilio — ' + r.direccion : 'Paso retirando por el local'}`,
  ...(r.notas ? [`Indicaciones: ${r.notas}`] : []),
  `Te llamamos al ${telefonoLargo(r.telefono)} si hace falta.`,
  '',
  'No se descontó ningún dinero: el cobro de este pedido no se procesa.',
].join('\n');

export const asuntoComprobante = (r: Recibo) => `Pedido ${r.numero} · El Tradicional`;

export function textoCorreo(estado: Recibo['envioCorreo'], r: Recibo): string {
  if (estado === 'simulado') {
    return 'Mensaje simulado: el envío de correo no está configurado en esta copia '
      + 'del sitio, así que no salió nada. El recuadro de arriba es el mensaje que '
      + 'habría llegado.';
  }
  if (estado === 'enviando') return 'Enviando el comprobante a tu correo…';
  if (estado === 'enviado') return `Comprobante enviado a ${r.correo}. Si no lo ves, mira en la carpeta de spam.`;
  return 'No pudimos enviarte el correo en este momento. Tu pedido '
    + `quedó registrado igual: apunta el número ${r.numero}.`;
}

export const avisoAprobado = (numero: string) => `Pago aprobado. Pedido ${numero}. Es una simulación: no se cobró nada.`;
