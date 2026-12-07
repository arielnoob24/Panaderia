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
  { id: 'resumen', nombre: 'Resumen', permiso: 'reportes.ver' },
  { id: 'pedidos', nombre: 'Pedidos', permiso: 'pedidos.ver_todos' },
  { id: 'productos', nombre: 'Productos', permiso: 'productos.gestionar' },
  { id: 'inventario', nombre: 'Inventario', permiso: 'inventario.ver' },
  { id: 'kardex', nombre: 'Kárdex', permiso: 'inventario.ver' },
  { id: 'insumos', nombre: 'Insumos', permiso: 'materiales.gestionar' },
  { id: 'recetas', nombre: 'Recetas', permiso: 'recetas.gestionar' },
  { id: 'compras', nombre: 'Compras', permiso: 'compras.aprobar' },
  { id: 'pagos', nombre: 'Pagos', permiso: 'pagos.registrar' },
  { id: 'bodega', nombre: 'Bodega', permiso: 'bodega.recibir' },
  { id: 'produccion', nombre: 'Producción', permiso: 'produccion.registrar' },
  { id: 'ajustes', nombre: 'Ajustes', permiso: 'inventario.reportar' },
  { id: 'equipo', nombre: 'Equipo', permiso: 'usuarios.gestionar' },
  { id: 'facturas', nombre: 'Facturas', permiso: 'facturas.anular' },
  { id: 'nomina', nombre: 'Nómina', permiso: 'nomina.aprobar' },
  { id: 'contabilidad', nombre: 'Contabilidad', permiso: 'contabilidad.aprobar' },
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
