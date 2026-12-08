import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Producto, fotoDe } from './producto';
import { leerCatalogo } from './reglas';
// El respaldo: COPIA de data/productos.json del sitio React (commit e4cd323).
// Si allá cambia, hay que copiarlo de nuevo.
import respaldo from './productos-respaldo.json';

// Si la API no contesta en este tiempo, se deja de esperar (como en React).
const ESPERA_MS = 4000;

// ---- CatalogoService: el catálogo de la tienda --------------------------
// Pide GET /productos a la API (la Edge Function). Si la API no contesta o
// responde mal, usa la copia de data/productos.json que va dentro del sitio,
// para que la tienda se vea igual. Si también el respaldo viniera mal, lo
// dice en error() y el resto del sitio sigue en pie.
@Injectable({ providedIn: 'root' })
export class CatalogoService {
  private readonly http = inject(HttpClient);

  readonly productos = signal<Producto[]>([]);
  // De dónde salió: 'api' o 'respaldo' (null mientras carga).
  readonly origen = signal<'api' | 'respaldo' | null>(null);
  readonly error = signal<string | null>(null);

  private carga: Promise<void> | null = null;

  // Se pide una sola vez: las demás llamadas esperan la misma carga.
  cargar(): Promise<void> {
    this.carga ??= this.pedir();
    return this.carga;
  }

  // Con el respaldo puesto, se vuelve a pedir a la API (el botón del aviso
  // "catálogo sin conexión" y la página de confirmar).
  reintentar(): Promise<void> {
    if (this.origen() !== 'respaldo') return this.cargar();
    this.carga = this.pedir();
    return this.carga;
  }

  // La foto pequeña de una línea de la canasta. La línea guarda el nombre con
  // el tamaño ("Pan de yuca grande"), así que vale el producto cuyo nombre es
  // el más largo que lo empieza. Sin catálogo todavía, ninguna.
  fotoDeLinea(nombre: string): string {
    let elegido: Producto | null = null;
    for (const p of this.productos()) {
      if (p.nombre === nombre) return fotoDe(p, 420);
      if (nombre.startsWith(`${p.nombre} `) && (!elegido || p.nombre.length > elegido.nombre.length)) elegido = p;
    }
    return elegido ? fotoDe(elegido, 420) : '';
  }

  private async pedir(): Promise<void> {
    try {
      const datos = await firstValueFrom(
        this.http.get<unknown>(`${environment.apiUrl}/productos`).pipe(timeout(ESPERA_MS)),
      );
      this.productos.set(leerCatalogo(datos, 'La API'));
      this.origen.set('api');
    } catch (fallo) {
      console.warn(`Catálogo: la API no respondió (${(fallo as Error).message}); se usa el respaldo.`);
      try {
        this.productos.set(leerCatalogo(respaldo, 'El respaldo'));
        this.origen.set('respaldo');
      } catch (malo) {
        this.error.set((malo as Error).message);
      }
    }
  }
}
