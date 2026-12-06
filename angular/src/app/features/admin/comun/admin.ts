import { HttpClient } from '@angular/common/http';
import { ElementRef, Injector, afterNextRender, inject, signal } from '@angular/core';
import { FalloApi, SIN_RED, pedirApi } from '../../../core/api';
import { limpiarLinea } from '../../../shared/formularios/validadores';

// ---- Lo común de las secciones del panel ------------------------------------------
// Como frontend/src/admin/useCarga.js y lo que repetía cada sección de React:
// pedir una lista a la API, llamar a una ruta que cambia algo y los formatos
// de números y fechas. El token lo pone el interceptor.

// Las rutas del panel hacen más que el catálogo: se espera más.
const ESPERA = 10000;

/** Lo que se le dice a quien usa el panel por un fallo de la API. */
export function textoDeFallo(e: unknown): string {
  const f = e as FalloApi;
  if (!f.estado) return SIN_RED;
  if (f.estado === 401) return 'Tu sesión caducó. Vuelve a iniciar sesión.';
  if (f.estado === 403) return 'Tu rol no tiene permiso para esto.';
  if (f.estado >= 500) return 'El servidor tuvo un problema. Inténtalo otra vez en un momento.';
  return f.message || 'Algo falló en el servidor. Inténtalo otra vez en un momento.';
}

/**
 * Lo que pide cada sección al llegar: su fase ('cargando', 'listo' o
 * 'fallo'), los datos y el texto del fallo. recargar() la vuelve a pedir
 * enseñando "Cargando…"; refrescar() la pide sin tapar la pantalla (el foco
 * no se pierde); ponerDatos() cambia lo que se ve sin pedir nada.
 */
export class Carga<T> {
  readonly fase = signal<'cargando' | 'listo' | 'fallo'>('cargando');
  readonly datos = signal<T | null>(null);
  readonly texto = signal('');
  private vez = 0;

  constructor(private readonly http: HttpClient, private readonly ruta: string, private readonly clave: string | null) {
    void this.pedir();
  }

  private async leer(): Promise<T> {
    const r = await pedirApi<Record<string, unknown>>(this.http, this.ruta, { espera: ESPERA });
    return (this.clave ? r[this.clave] ?? r : r) as T;
  }

  private async pedir(): Promise<void> {
    const esta = ++this.vez; // solo cuenta la respuesta de la última vez
    try {
      const datos = await this.leer();
      if (esta !== this.vez) return;
      this.datos.set(datos);
      this.fase.set('listo');
    } catch (e) {
      if (esta !== this.vez) return;
      this.texto.set(textoDeFallo(e));
      this.fase.set('fallo');
    }
  }

  recargar(): void {
    this.fase.set('cargando');
    this.datos.set(null);
    void this.pedir();
  }

  /** Si falla, recarga (o nada, con callado: se queda lo que se veía). */
  async refrescar(callado = false): Promise<void> {
    try {
      this.datos.set(await this.leer());
    } catch {
      if (!callado) this.recargar();
    }
  }

  ponerDatos(datos: T): void {
    this.datos.set(datos);
  }
}

/** Una Carga para la sección que la crea (en su constructor). */
export const cargar = <T>(ruta: string, clave: string | null = null): Carga<T> => new Carga<T>(inject(HttpClient), ruta, clave);

/**
 * Lo que cambia algo (un botón o un formulario): si está trabajando y el
 * error. hacer() devuelve { datos } si salió bien, o null y deja el error.
 */
export class Llamada {
  readonly trabajando = signal(false);
  readonly error = signal('');
  private readonly http = inject(HttpClient);

  async hacer<T>(ruta: string, metodo: 'POST' | 'PUT', cuerpo?: unknown): Promise<{ datos: T } | null> {
    if (this.trabajando()) return null;
    this.trabajando.set(true);
    this.error.set('');
    try {
      return { datos: await pedirApi<T>(this.http, ruta, { metodo, cuerpo, espera: ESPERA }) };
    } catch (e) {
      this.error.set(textoDeFallo(e));
      return null;
    } finally {
      this.trabajando.set(false);
    }
  }
}

/** Lleva el foco a un elemento cuando ya esté pintado. */
export function enfocarLuego(injector: Injector, el: () => ElementRef<HTMLElement> | undefined): void {
  afterNextRender(() => el()?.nativeElement.focus(), { injector });
}

/** Los textos de un formulario, limpios para mandarlos (validadores.ts). */
export const limpios = <T extends object>(v: T): T =>
  Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'string' ? limpiarLinea(x) : x])) as T;

// ---- Formatos --------------------------------------------------------------------
const cifras = new Intl.NumberFormat('es-EC', { maximumFractionDigits: 2 });
/** 1234.5 -> "1.234,5", como lo escribe la tienda. */
export const numero = (n: unknown): string => cifras.format(Number(n));
/** "2026-12-05" -> "5 de diciembre de 2026". */
export const dia = (iso: string): string =>
  new Date(`${String(iso).slice(0, 10)}T12:00:00`).toLocaleDateString('es-EC', { day: 'numeric', month: 'long', year: 'numeric' });
/** "1,5" y "1.5" valen lo mismo. */
export const aNumero = (texto: unknown): number => Number(String(texto ?? '').trim().replace(',', '.'));
