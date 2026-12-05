import { Producto, idDe } from '../catalogo/producto';
import { enLista } from './cobro';
import { MAX_UNIDADES, ParLinea } from './pedido';

// ---- Pedir lo mismo otra vez -------------------------------------------------------
// Copia de frontend/src/pedido/pedirOtraVez.js. Función pura: entra un pedido
// (o la canasta predeterminada, o los favoritos), el catálogo de hoy y lo que
// ya hay en la canasta; sale lo que hay que sumar y el aviso.
//   - entra lo que sigue en el catálogo y disponible, con el mismo tamaño;
//   - con el precio de hoy, sumado a lo que haya, con el tope de siempre;
//   - lo que ya no está se dice por su nombre: "Ya no tenemos Palanqueta".

// Lo que hoy se puede pedir, por id de línea (uno por tamaño).
function ofertaDeHoy(productos: Producto[]): Map<string, { nombre: string; precio: number }> {
  const oferta = new Map<string, { nombre: string; precio: number }>();
  for (const p of productos) {
    if (!p.disponible) continue;
    const variantes = p.tamanos.length
      ? p.tamanos.map((t) => ({ nombre: `${p.nombre} ${t.valor}`, precio: t.precio }))
      : [{ nombre: p.nombre, precio: p.precio }];
    for (const v of variantes) oferta.set(idDe(v.nombre), v);
  }
  return oferta;
}

export interface LineaASumar { id: string; nombre: string; precio: number; cantidad: number; }

export function pedirOtraVez(
  pedido: { lineas?: { nombre?: string; cantidad?: number }[] },
  productos: Producto[],
  enCanasta: ParLinea[] = [],
): { lineas: LineaASumar[]; aviso: string; entro: boolean } {
  const oferta = ofertaDeHoy(productos);
  const yaHay = new Map(enCanasta.map(([id, l]) => [id, l.cantidad]));
  const lineas: LineaASumar[] = [];
  const entran: string[] = [];
  const faltan: string[] = [];
  const topados: string[] = [];
  for (const l of Array.isArray(pedido?.lineas) ? pedido.lineas : []) {
    const nombre = String(l?.nombre || '');
    const cantidad = Math.floor(Number(l?.cantidad) || 0);
    if (!nombre || cantidad < 1) continue;
    const id = idDe(nombre);
    const hoy = oferta.get(id);
    if (!hoy) { faltan.push(nombre); continue; }
    const antes = yaHay.get(id) || 0;
    const caben = Math.max(0, MAX_UNIDADES - antes);
    const suma = Math.min(cantidad, caben);
    if (suma < cantidad) topados.push(hoy.nombre);
    if (suma < 1) continue;
    yaHay.set(id, antes + suma);
    lineas.push({ id, nombre: hoy.nombre, precio: hoy.precio, cantidad: suma });
    entran.push(`${suma} × ${hoy.nombre}`);
  }

  const partes: string[] = [];
  if (entran.length) partes.push(`Pusimos en tu canasta ${enLista(entran)}, con el precio de hoy.`);
  if (topados.length) {
    partes.push(`${enLista(topados)} ya ${topados.length === 1 ? 'llega' : 'llegan'} al máximo de ${MAX_UNIDADES} por producto.`);
  }
  if (faltan.length) partes.push(`Ya no tenemos ${enLista(faltan)}.`);
  if (!entran.length) partes.push('No pusimos nada en tu canasta.');
  return { lineas, aviso: partes.join(' '), entro: lineas.length > 0 };
}
