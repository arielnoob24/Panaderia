import { ChangeDetectionStrategy, Component, ElementRef, Injector, ViewEncapsulation, afterNextRender, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PanelService, SECCIONES } from '../../core/admin/panel.service';
import { MarcoCuenta } from '../cuenta/comun/marco-cuenta';
import { AvisoSinPanel } from './sin-panel';
import { ResumenAdmin } from './secciones/resumen';
import { PedidosAdmin } from './secciones/pedidos';
import { ProductosAdmin } from './secciones/productos';
import { InventarioAdmin } from './secciones/inventario';
import { ComprasAdmin } from './secciones/compras';
import { BodegaAdmin } from './secciones/bodega';
import { ProduccionAdmin } from './secciones/produccion';
import { AjustesAdmin } from './secciones/ajustes';
import { EquipoAdmin } from './secciones/equipo';
import { FacturasAdmin } from './secciones/facturas';
import { NominaAdmin } from './secciones/nomina';
import { ContabilidadAdmin } from './secciones/contabilidad';
import { KardexAdmin } from './secciones/kardex';
import { InsumosAdmin } from './secciones/insumos';
import { RecetasAdmin } from './secciones/recetas';
import { PagosAdmin } from './secciones/pagos';
import { AYUDA } from './comun/ayuda';
import { EstadosPanel, MENU } from './comun/menu';

// ---- /admin: el panel de quien atiende el local ------------------------------------------
// Como frontend/src/admin/Panel.jsx. Cada sección sale solo si el rol tiene
// su permiso (PanelService, que pregunta GET /admin/yo), y la API lo vuelve a
// mirar en cada ruta. /admin, o una sección que el rol no tiene, lleva a la
// primera que sí. Sin sesión ni se llega aquí (rolGuard).
@Component({
  selector: 'app-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  styleUrl: './comun/admin.css',
  imports: [
    MarcoCuenta, RouterLink, AvisoSinPanel, ResumenAdmin, PedidosAdmin, ProductosAdmin, InventarioAdmin, ComprasAdmin,
    BodegaAdmin, ProduccionAdmin, AjustesAdmin, EquipoAdmin, FacturasAdmin, NominaAdmin, ContabilidadAdmin,
    KardexAdmin, InsumosAdmin, RecetasAdmin, PagosAdmin,
  ],
  templateUrl: './panel.html',
  providers: [EstadosPanel],
  host: { '(document:keydown.escape)': 'abierta() && cerrar(true)' },
})
export class Panel {
  /** La sección de la dirección (la pone el router: withComponentInputBinding). */
  readonly seccion = input('');

  protected readonly panel = inject(PanelService);
  protected readonly estados = inject(EstadosPanel);
  protected readonly menu = MENU;
  private readonly router = inject(Router);
  protected readonly actual = computed(() => this.panel.secciones().find((s) => s.id === this.seccion()));
  // /admin/otra: una sección que no existe en el panel (no una que el rol no tiene).
  protected readonly noExiste = computed(() => !!this.seccion() && !SECCIONES.some((x) => x.id === this.seccion()));
  // Una sección que existe pero este rol no tiene (Mateo en Contabilidad):
  // se dice por qué, en vez de llevarlo a otra sin explicar.
  protected readonly sinPermiso = computed(() => SECCIONES.find((x) => x.id === this.seccion() && !this.actual()) ?? null);
  protected readonly ayuda = computed(() => AYUDA[this.actual()?.id ?? ''] ?? null);
  // El paso siguiente, solo si esta cuenta puede abrir esa sección.
  protected readonly siguiente = computed(() => {
    const sig = this.ayuda()?.siguiente;
    const x = sig && this.panel.secciones().find((s) => s.id === sig.id);
    return x ? { id: x.id, nombre: x.nombre, porque: sig.porque } : null;
  });
  // Abierta en pantallas anchas; en el teléfono empieza plegada.
  protected readonly ayudaAbierta = signal(typeof matchMedia === 'undefined' || !matchMedia('(max-width: 899px)').matches);
  protected readonly pestana = computed(() => {
    const s = this.actual();
    if (this.noExiste()) return 'Sección no encontrada | Panel';
    if (this.sinPermiso()) return 'Sin permiso | Panel';
    return this.panel.listo() && s ? `${s.nombre} | Panel` : 'Panel de administración';
  });

  // En el teléfono la tarjeta se abre encima con el botón "Secciones".
  protected readonly abierta = signal(false);
  private readonly boton = viewChild<ElementRef<HTMLButtonElement>>('boton');
  private readonly tarjeta = viewChild<ElementRef<HTMLElement>>('tarjeta');
  private readonly injector = inject(Injector);

  protected abrir(): void {
    this.abierta.set(true);
    // El foco entra en la tarjeta, en la sección abierta, cuando ya se ve.
    afterNextRender(() => {
      const t = this.tarjeta()?.nativeElement;
      (t?.querySelector<HTMLElement>('[aria-current="page"]') ?? t?.querySelector<HTMLElement>('a'))?.focus();
    }, { injector: this.injector });
  }

  /** Cierra la tarjeta del teléfono; con volver, el foco regresa al botón (Escape o un toque fuera). */
  protected cerrar(volver: boolean): void {
    if (!this.abierta()) return;
    this.abierta.set(false);
    if (volver) this.boton()?.nativeElement.focus();
  }

  // Si el foco sale de la tarjeta abierta (Tab fuera), se cierra.
  protected salio(e: FocusEvent): void {
    const a = e.relatedTarget as Node | null;
    if (a && !this.tarjeta()?.nativeElement.contains(a) && a !== this.boton()?.nativeElement) this.cerrar(false);
  }

  constructor() {
    // Los estados de la tarjeta, al abrir el panel y cada vez que se cambia de sección.
    effect(() => {
      this.seccion();
      const ids = this.panel.secciones().map((x) => x.id);
      if (this.panel.listo() && ids.length) untracked(() => void this.estados.cargar(ids));
    });
    // Al cambiar de sección, la tarjeta del teléfono se cierra.
    effect(() => { this.seccion(); untracked(() => this.abierta.set(false)); });

    // /admin, o una sección que este rol no tiene: a la primera que sí, sin
    // dejar rastro en Atrás.
    effect(() => {
      const secciones = this.panel.secciones();
      if (this.panel.listo() && secciones.length && !this.actual() && !this.noExiste() && !this.sinPermiso()) {
        void this.router.navigate(['/admin', secciones[0].id], { replaceUrl: true });
      }
    });
  }
}
