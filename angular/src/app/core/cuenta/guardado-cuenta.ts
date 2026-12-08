import { idDe } from '../catalogo/producto';
import { MAX_UNIDADES, ParLinea } from '../pedido/pedido';
import { LineaFija, limpiarFija } from './canasta-fija.service';
import { limpiarFavoritos } from './favoritos.service';

// ---- La canasta, la predeterminada y los favoritos en la cuenta ---------------
// La API los guarda por cuenta (GET y PUT /cuenta/guardado; la base revisa
// cada línea en FN_CUENTA_GUARDAR). Aquí, las cuentas puras: cómo se juntan
// lo de este navegador y lo de la cuenta, y cómo se mandan.

/** Una línea como la guarda la base: { id, nombre, precio, cantidad 1–100 }. */
export interface LineaCuenta { id: string; nombre: string; precio: number; cantidad: number; }
export interface Guardado { canasta: LineaCuenta[]; predeterminada: LineaCuenta[]; favoritos: string[]; }

// La base acepta hasta 60 líneas y 2 decimales en el precio.
const MAX_LINEAS_CUENTA = 60;
const centavos = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

/** Lo que llega de la API, revisado (la respuesta también se revisa). */
export function leerGuardado(dato: unknown): Guardado {
  const d = (dato && typeof dato === 'object' ? dato : {}) as Record<string, unknown>;
  const lineas = (x: unknown): LineaCuenta[] => (Array.isArray(x) ? x : [])
    .filter((l) => l && typeof l === 'object' && typeof l.nombre === 'string' && l.nombre.trim())
    .map((l) => ({
      id: String(l.id || idDe(l.nombre)),
      nombre: String(l.nombre),
      precio: centavos(l.precio),
      cantidad: Math.min(MAX_UNIDADES, Math.max(1, Math.floor(Number(l.cantidad) || 1))),
    }));
  return { canasta: lineas(d['canasta']), predeterminada: lineas(d['predeterminada']), favoritos: limpiarFavoritos(d['favoritos']) };
}

/** La canasta para la cuenta. */
export const canastaParaCuenta = (lineas: ParLinea[]): LineaCuenta[] => lineas
  .filter(([, l]) => l.cantidad >= 1)
  .slice(0, MAX_LINEAS_CUENTA)
  .map(([id, l]) => ({ id, nombre: l.nombre, precio: centavos(l.precio), cantidad: Math.min(MAX_UNIDADES, Math.floor(l.cantidad)) }));

/** La predeterminada guarda nombre y cantidad; el precio, siempre el de hoy. */
export const fijaParaCuenta = (lineas: LineaFija[]): LineaCuenta[] => limpiarFija(lineas)
  .map((l) => ({ id: idDe(l.nombre), nombre: l.nombre, precio: 0, cantidad: l.cantidad }));
export const fijaDeCuenta = (lineas: LineaCuenta[]): LineaFija[] => limpiarFija(lineas.map((l) => ({ nombre: l.nombre, cantidad: l.cantidad })));

/** Los favoritos de los dos lados, sin repetir: primero los de la cuenta. */
export const unirFavoritos = (cuenta: string[], local: string[]): string[] => limpiarFavoritos([...cuenta, ...local]);

/**
 * Al entrar, qué queda en este navegador:
 * - favoritos: los de los dos lados;
 * - predeterminada: la de la cuenta; si la cuenta no tiene, la de aquí;
 * - canasta: la de aquí si tiene algo; vacía, se trae la de la cuenta.
 * Lo que entonces difiera de lo que tiene la cuenta se le manda después
 * (GuardadoCuentaService compara con lo último que la cuenta tiene).
 */
export function alEntrar(cuenta: Guardado, local: { canasta: ParLinea[]; fija: LineaFija[]; favoritos: string[] }) {
  return {
    favoritos: unirFavoritos(cuenta.favoritos, local.favoritos),
    fija: cuenta.predeterminada.length ? fijaDeCuenta(cuenta.predeterminada) : local.fija,
    traerCanasta: !local.canasta.length && cuenta.canasta.length > 0,
  };
}
