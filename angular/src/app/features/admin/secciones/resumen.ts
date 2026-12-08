import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { dinero } from '../../../core/catalogo/producto';
import { cargar } from '../comun/admin';
import { Seccion } from '../comun/seccion';

// ---- Panel, Resumen: cómo va el día ------------------------------------------------
// Como frontend/src/admin/Resumen.jsx: ventas de hoy y del mes (sin los
// cancelados), cuántos faltan por entregar y lo más vendido en 30 días. Todo
// lo suma la base. "Por entregar" es lo que urge: si hay, se resalta y lleva
// a Pedidos.

interface Resumen {
  hoy: { ventas: number; pedidos: number };
  mes: { ventas: number; pedidos: number };
  pendientes: number;
  masVendidos: { nombre: string; unidades: number }[];
}

const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

@Component({
  selector: 'app-admin-resumen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Seccion, RouterLink],
  template: `
    <app-seccion id="admin-resumen" titulo="Cómo va el día" que="el resumen" [carga]="carga">
      @if (carga.datos(); as r) {
        <!-- Cada cifra dice de qué periodo es: no todas miran lo mismo. -->
        <p class="admin-nota">Hora de Ecuador. Los pedidos cancelados no cuentan.</p>
        <dl class="admin-cifras">
          <div><dt>Ventas de hoy</dt><dd>{{ dinero(+r.hoy.ventas) }}<small>{{ cuantos(r.hoy.pedidos, 'pedido', 'pedidos') }} · {{ hoy }}</small></dd></div>
          <div><dt>Ventas del mes</dt><dd>{{ dinero(+r.mes.ventas) }}<small>{{ cuantos(r.mes.pedidos, 'pedido', 'pedidos') }} · {{ mes }}</small></dd></div>
          <div [class.admin-cifra-urge]="r.pendientes">
            <dt>Por entregar</dt>
            <dd>{{ r.pendientes }}<small>{{ r.pendientes === 1 ? 'pedido sin cerrar' : 'pedidos sin cerrar' }}, de cualquier fecha</small>
              @if (r.pendientes) { <a class="admin-cifra-ir" routerLink="/admin/pedidos">Ver los pedidos por atender</a> }
            </dd>
          </div>
        </dl>
        <h3 class="admin-subtitulo">Lo más vendido en los últimos 30 días</h3>
        <p class="admin-nota">Del {{ hace30 }} a hoy, en unidades (los 5 primeros).</p>
        @if (r.masVendidos.length) {
          <ol class="admin-lista">
            @for (p of r.masVendidos; track p.nombre) {
              <li><span>{{ p.nombre }}</span><strong>{{ cuantos(p.unidades, 'unidad', 'unidades') }}</strong></li>
            }
          </ol>
        } @else {
          <p class="admin-vacio">Todavía no hay ventas en los últimos 30 días.</p>
        }
      }
    </app-seccion>
  `,
})
export class ResumenAdmin {
  protected readonly carga = cargar<Resumen>('/admin/resumen');
  protected readonly dinero = dinero;
  protected readonly cuantos = cuantos;
  // Los periodos, dichos con fechas: "lunes 7 de diciembre", "1 al 7 de diciembre".
  private readonly ahora = new Date();
  protected readonly hoy = this.ahora.toLocaleDateString('es-EC', { weekday: 'long', day: 'numeric', month: 'long' });
  protected readonly mes = `del 1 al ${this.ahora.toLocaleDateString('es-EC', { day: 'numeric', month: 'long' })}`;
  protected readonly hace30 = new Date(this.ahora.getTime() - 30 * 864e5).toLocaleDateString('es-EC', { day: 'numeric', month: 'long' });
}
