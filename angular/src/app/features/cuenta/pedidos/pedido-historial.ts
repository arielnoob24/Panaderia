import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { PedidoGuardado } from '../../../core/almacenamiento/historial';
import { AvisosService } from '../../../core/avisos.service';
import { CatalogoService } from '../../../core/catalogo/catalogo.service';
import { dinero } from '../../../core/catalogo/producto';
import { pedirOtraVez } from '../../../core/pedido/pedir-otra-vez';
import { marcaBonita } from '../../../core/pedido/pedido';
import { PedidoService } from '../../../core/pedido/pedido.service';
import { CanastaService } from '../../store/canasta/canasta.service';

// ---- Un pedido de Mis pedidos ----------------------------------------------------
// Como Pedido() de frontend/src/cuenta/MisPedidos.jsx: un <details> que
// cerrado enseña número, total, fecha y cuántas cosas llevaba; abierto, lo
// que llevaba línea a línea y cómo se pagó y se recibió. El navegador ya sabe
// abrirlo y cerrarlo con ratón, dedo y teclado. Sin la animación de altura
// de Motion: se abre en el acto.
//
// "Pedir otra vez": lo que siga en el catálogo y disponible va a la canasta
// con el precio de hoy (core/pedido/pedir-otra-vez.ts). Si entra algo se
// abre la canasta; siempre se dice qué entró y qué no.
@Component({
  selector: 'app-pedido-historial',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `:host { display: contents; }`,
  template: `
    <details class="cuenta-pedido" [class.is-abierto]="abierto()" (toggle)="alCambiar($event)">
      <summary>
        <span class="cuenta-pedido-numero">{{ p().numero }}</span>
        <strong>{{ dinero(+p().total || 0) }}</strong>
        <span class="cuenta-pedido-fecha">{{ fecha() }}</span>
        <span class="cuenta-pedido-detalle">
          {{ cuantos() }} {{ cuantos() === 1 ? 'unidad' : 'unidades' }}{{ p().modo === 'domicilio' ? ' · a domicilio' : ' · para retirar' }}{{ p().estado === 'Cancelado' ? ' · cancelado' : '' }}
        </span>
      </summary>
      <div class="cuenta-pedido-despliegue">
        <div class="cuenta-pedido-cuerpo">
          <ul class="cuenta-pedido-lineas">
            @for (l of lineas(); track $index) {
              <li><span>{{ l.cantidad }} × {{ l.nombre }}</span><span>{{ dinero((+l.precio || 0) * (+l.cantidad || 0)) }}</span></li>
            }
          </ul>
          <dl class="cuenta-pedido-cuentas">
            <div><dt>Subtotal</dt><dd>{{ dinero(+p().subtotal || 0) }}</dd></div>
            <div><dt>Envío</dt><dd>{{ +p().envio ? dinero(+p().envio) : 'Gratis' }}</dd></div>
            <div><dt>Total</dt><dd>{{ dinero(+p().total || 0) }}</dd></div>
            @if (p().metodo) { <div><dt>Pago</dt><dd>{{ p().metodo }}</dd></div> }
            <!-- Solo los que vienen de la base saben en qué van. -->
            @if (p().estado) { <div><dt>Estado</dt><dd class="cuenta-pedido-estado">{{ p().estado }}</dd></div> }
            <div><dt>Entrega</dt><dd>{{ p().modo === 'domicilio' ? (p().direccion || 'A domicilio') : 'Retiro en el local' }}</dd></div>
          </dl>
          <p class="cuenta-pedido-acciones">
            <button class="cuenta-pedido-otra" type="button" [attr.aria-label]="'Pedir otra vez lo del ' + p().numero" (click)="otraVez()">
              Pedir otra vez
            </button>
          </p>
          @if (nota()) { <p class="cuenta-pedido-nota">{{ nota() }}</p> }
        </div>
      </div>
    </details>
  `,
})
export class PedidoHistorial {
  readonly p = input.required<PedidoGuardado>();
  private readonly pedido = inject(PedidoService);
  private readonly canasta = inject(CanastaService);
  private readonly catalogo = inject(CatalogoService);
  private readonly avisos = inject(AvisosService);

  protected readonly dinero = dinero;
  protected readonly abierto = signal(false);
  // El aviso se queda escrito bajo el botón: la región de avisos no se ve.
  protected readonly nota = signal('');
  protected readonly lineas = computed(() => (Array.isArray(this.p().lineas) ? this.p().lineas : []));
  protected readonly cuantos = computed(() => this.lineas().reduce((s, l) => s + (Number(l.cantidad) || 0), 0));
  protected readonly fecha = computed(() => marcaBonita(new Date(this.p().fecha)));

  protected alCambiar(e: Event): void {
    this.abierto.set((e.target as HTMLDetailsElement).open);
  }

  protected async otraVez(): Promise<void> {
    await this.catalogo.cargar();
    const r = pedirOtraVez(this.p(), this.catalogo.productos(), this.pedido.lineas());
    if (r.entro) {
      this.pedido.hacer({ tipo: 'sumar', lineas: r.lineas });
      this.canasta.abrir();
    }
    this.avisos.avisar(r.aviso);
    this.nota.set(r.aviso);
  }
}
