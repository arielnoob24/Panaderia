import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { FalloApi, pedirApi } from '../api';
import { AuthService } from '../auth/auth.service';

// ---- Qué puede ver quien tiene la sesión abierta -------------------------------
// Como frontend/src/admin/usePanel.js: la página pregunta a la API
// (GET /admin/yo) qué rol tiene la cuenta y qué permisos le da; con eso
// enseña u oculta el panel y sus secciones. Esconder no protege nada: cada
// ruta /admin de la API vuelve a mirar el permiso.

// Cada sección del panel con el permiso que la abre, en el orden de las pestañas.
export const SECCIONES = [
  // Ventas: lo que pasa con el cliente, del pedido a la factura.
  { id: 'resumen', nombre: 'Resumen', permiso: 'reportes.ver', grupo: 'Ventas' },
  { id: 'pedidos', nombre: 'Pedidos', permiso: 'pedidos.ver_todos', grupo: 'Ventas' },
  { id: 'productos', nombre: 'Productos', permiso: 'productos.gestionar', grupo: 'Ventas' },
  { id: 'facturas', nombre: 'Facturas', permiso: 'facturas.anular', grupo: 'Ventas' },
  // Producción e inventario: los insumos, la receta que los usa, la horneada
  // que los gasta y lo que queda (con su historial y sus correcciones).
  { id: 'insumos', nombre: 'Insumos', permiso: 'materiales.gestionar', grupo: 'Producción e inventario' },
  { id: 'recetas', nombre: 'Recetas', permiso: 'recetas.gestionar', grupo: 'Producción e inventario' },
  { id: 'produccion', nombre: 'Producción', permiso: 'produccion.registrar', grupo: 'Producción e inventario' },
  { id: 'inventario', nombre: 'Inventario', permiso: 'inventario.ver', grupo: 'Producción e inventario' },
  { id: 'kardex', nombre: 'Kárdex', permiso: 'inventario.ver', grupo: 'Producción e inventario' },
  { id: 'ajustes', nombre: 'Ajustes', permiso: 'inventario.reportar', grupo: 'Producción e inventario' },
  // Compras y pagos: pedir al proveedor, recibir y pagarle.
  { id: 'compras', nombre: 'Compras', permiso: 'compras.aprobar', grupo: 'Compras y pagos' },
  { id: 'bodega', nombre: 'Bodega', permiso: 'bodega.recibir', grupo: 'Compras y pagos' },
  { id: 'pagos', nombre: 'Pagos', permiso: 'pagos.registrar', grupo: 'Compras y pagos' },
  // Administración: las cuentas del negocio y su gente.
  { id: 'contabilidad', nombre: 'Contabilidad', permiso: 'contabilidad.aprobar', grupo: 'Administración' },
  { id: 'equipo', nombre: 'Equipo', permiso: 'usuarios.gestionar', grupo: 'Administración' },
  { id: 'nomina', nombre: 'Nómina', permiso: 'nomina.aprobar', grupo: 'Administración' },
] as const;

export type Seccion = (typeof SECCIONES)[number];
interface Yo { rol: string; permisos: string[]; }

@Injectable({ providedIn: 'root' })
export class PanelService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  // { correo, yo }: la respuesta y de qué cuenta es. yo null = sin permisos.
  private readonly lectura = signal<{ correo: string; yo: Yo | null } | null>(null);
  private preguntado = '';

  // Listo cuando la respuesta es de la cuenta que está abierta ahora.
  readonly listo = computed(() => this.auth.dentro() && this.lectura()?.correo === this.auth.cuenta()?.correo);
  readonly rol = computed(() => (this.listo() ? this.lectura()?.yo?.rol ?? '' : ''));
  readonly permisos = computed(() => (this.listo() ? this.lectura()?.yo?.permisos ?? [] : []));
  readonly secciones = computed(() => SECCIONES.filter((s) => this.permisos().includes(s.permiso)));
  readonly hayPanel = computed(() => this.secciones().length > 0);
  // Las secciones visibles en sus bloques (Ventas, Producción e inventario...), en orden.
  readonly grupos = computed(() => {
    const grupos: { nombre: string; secciones: Seccion[] }[] = [];
    for (const x of this.secciones()) {
      const g = grupos.at(-1);
      if (g?.nombre === x.grupo) g.secciones.push(x);
      else grupos.push({ nombre: x.grupo, secciones: [x] });
    }
    return grupos;
  });

  constructor() {
    // Al entrar (o cambiar de cuenta) se pregunta una vez. Al personal nada
    // más: a un cliente el token ya le dice que no hay panel, y así no hay
    // una petición de más para quien solo viene a comprar.
    effect(() => {
      const correo = this.auth.dentro() ? this.auth.cuenta()?.correo ?? '' : '';
      if (!correo) { this.lectura.set(null); this.preguntado = ''; return; }
      if (!this.auth.esPersonal()) { this.lectura.set({ correo, yo: null }); return; }
      // Los datos frescos de la misma cuenta (llegan tras arrancar) no vuelven a preguntar.
      if (this.preguntado === correo) return;
      this.preguntado = correo;
      void this.preguntar(correo);
    });
  }

  private async preguntar(correo: string): Promise<void> {
    try {
      this.lectura.set({ correo, yo: await pedirApi<Yo>(this.http, '/admin/yo', { espera: 8000 }) });
    } catch (e) {
      // 401, 403 o 404: sin panel. Sin red no se sabe: tampoco se enseña.
      const f = e as FalloApi;
      this.lectura.set({ correo, yo: f.estado ? null : { rol: '', permisos: [] } });
    }
  }
}
