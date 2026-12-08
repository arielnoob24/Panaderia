import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MarcoCuenta } from '../comun/marco-cuenta';
import { pedidosGuardados } from '../comun/pedidos-guardados';
import { PedidoHistorial } from './pedido-historial';
import { ResumenPedidos } from './resumen-pedidos';

// ---- /cuenta/pedidos: Mis pedidos ------------------------------------------------
// Como frontend/src/cuenta/MisPedidos.jsx: los pedidos de la cuenta (los de
// la API y los que solo están en este navegador), el más nuevo arriba, con
// el resumen en SQLite encima.
@Component({
  selector: 'app-mis-pedidos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MarcoCuenta, PedidoHistorial, ResumenPedidos],
  template: `
    <app-marco-cuenta paso="pedidos" titulo="Mis pedidos">
      <div class="cuenta-formulario">
        <div class="cuenta-cuerpo">
          @if (aviso) { <p class="cuenta-motivo" role="status">{{ aviso }}</p> }
          @if (pedidos(); as lista) {
            @if (!lista.length) {
              <p class="cuenta-historial-vacio">
                Todavía no tienes pedidos. Cuando hagas uno, aparecerá aquí con su número, lo que pediste y cómo pagaste.
              </p>
            } @else {
              <app-resumen-pedidos [pedidos]="lista" />
            }
            <ul class="cuenta-historial">
              @for (p of lista; track p.numero) { <li><app-pedido-historial [p]="p" /></li> }
            </ul>
          }
          <p class="cuenta-nota">Tus pedidos quedan guardados en tu cuenta: los ves desde cualquier equipo en el que inicies sesión.</p>
        </div>
        <div class="cuenta-pie">
          <a class="cuenta-salir cuenta-volver-datos" routerLink="/cuenta">Volver a mis datos</a>
        </div>
      </div>
    </app-marco-cuenta>
  `,
})
export class MisPedidos {
  protected readonly pedidos = pedidosGuardados();
  // Llegar aquí desde un comprobante que ya no está abierto (se recargó o
  // se abrió la dirección suelta): se dice por qué.
  protected readonly aviso = String((history.state as { aviso?: string } | null)?.aviso ?? '');
}
