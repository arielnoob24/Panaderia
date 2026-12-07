import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PanelService } from '../../core/admin/panel.service';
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

// ---- /admin: el panel de quien atiende el local ------------------------------------------
// Como frontend/src/admin/Panel.jsx. Cada pestaña sale solo si el rol tiene
// su permiso (PanelService, que pregunta GET /admin/yo), y la API lo vuelve a
// mirar en cada ruta. /admin, o una pestaña que el rol no tiene, lleva a la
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
})
export class Panel {
  /** La sección de la dirección (la pone el router: withComponentInputBinding). */
  readonly seccion = input('');

  protected readonly panel = inject(PanelService);
  private readonly router = inject(Router);
  protected readonly actual = computed(() => this.panel.secciones().find((s) => s.id === this.seccion()));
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
    return this.panel.listo() && s ? `${s.nombre} | Panel` : 'Panel de administración';
  });

  constructor() {
    // /admin, o una pestaña que este rol no tiene: a la primera que sí, sin
    // dejar rastro en Atrás.
    effect(() => {
      const secciones = this.panel.secciones();
      if (this.panel.listo() && secciones.length && !this.actual()) {
        void this.router.navigate(['/admin', secciones[0].id], { replaceUrl: true });
      }
    });
  }
}
