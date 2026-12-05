import { Injectable, computed, inject, signal } from '@angular/core';
import { StorageService } from '../almacenamiento/storage.service';
import { AuthService } from '../auth/auth.service';
import { MAX_UNIDADES } from '../pedido/pedido';

// ---- La canasta predeterminada de cada cuenta ------------------------------------
// Como frontend/src/servicios/canastaFija.js y estado/CanastaFijaProvider.jsx:
// una por cuenta, guardada en este navegador por correo (la misma clave que
// React). Una lista de { nombre, cantidad }: el nombre es el de la línea de
// la canasta, con el tamaño dentro, y el precio no se guarda (siempre el de hoy).
const PREFIJO = 'tradicional:canasta-fija:';
export const MAX_LINEAS = 30;

export interface LineaFija { nombre: string; cantidad: number; }

const claveDe = (correo: string) => `${PREFIJO}${correo.trim().toLowerCase()}`;

// Nombre en texto, cantidad entera entre 1 y el tope, sin repetir nombres.
export function limpiarFija(dato: unknown): LineaFija[] {
  if (!Array.isArray(dato)) return [];
  const vistos = new Map<string, LineaFija>();
  for (const l of dato) {
    const nombre = typeof l?.nombre === 'string' ? l.nombre.trim() : '';
    const cantidad = Math.floor(Number(l?.cantidad));
    if (!nombre || !Number.isFinite(cantidad) || cantidad < 1) continue;
    if (!vistos.has(nombre)) vistos.set(nombre, { nombre, cantidad: Math.min(cantidad, MAX_UNIDADES) });
    if (vistos.size >= MAX_LINEAS) break;
  }
  return [...vistos.values()];
}

@Injectable({ providedIn: 'root' })
export class CanastaFijaService {
  private readonly almacen = inject(StorageService);
  private readonly auth = inject(AuthService);

  private readonly correo = computed(() => (this.auth.dentro() ? this.auth.cuenta()?.correo ?? '' : ''));
  private readonly cambios = signal(0);
  readonly lineas = computed(() => {
    this.cambios();
    const correo = this.correo();
    return correo ? limpiarFija(this.almacen.leer(claveDe(correo))) : [];
  });

  /** La reemplaza entera y la guarda. Sin sesión no hace nada. */
  poner(nuevas: LineaFija[]): void {
    const correo = this.correo();
    if (!correo) return;
    this.almacen.guardar(claveDe(correo), limpiarFija(nuevas));
    this.cambios.update((n) => n + 1);
  }
}
