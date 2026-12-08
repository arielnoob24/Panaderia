import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { dinero } from '../../../core/catalogo/producto';
import { marcaBonita } from '../../../core/pedido/pedido';
import { AvisosService } from '../../../core/avisos.service';
import { Llamada, cargar, enfocarLuego } from '../comun/admin';
import { Seccion } from '../comun/seccion';
import { Confirma } from '../comun/confirma';
import { EstadosPanel } from '../comun/menu';
import { PanelService } from '../../../core/admin/panel.service';

// ---- Panel, Pedidos: los de todos los clientes ---------------------------------------
// Como frontend/src/admin/Pedidos.jsx: el más nuevo arriba, "Por atender" o
// "Todos". Cada pedido enseña quién lo hizo, qué lleva y cómo se entrega, y
// un botón que lo pasa al estado siguiente: Pendiente de pago -> Pagado ->
// En preparación -> Listo para retirar (o En camino) -> Entregado. Entregar y
// cancelar no se deshacen: piden confirmar, y la pregunta se queda hasta que se responda (como en
// las demás secciones: nada se retira solo mientras alguien lo lee). Las
// reglas las vuelve a poner la base: aquí solo se ofrece lo que tiene sentido.
// Lo ocupado es aria-disabled y no disabled, para que el foco no se pierda.

interface PedidoAdmin {
  numero: string;
  estado: string;
  modo: string;
  direccion?: string;
  metodo: string;
  cliente: string;
  celular: string;
  fecha: string;
  total: number;
  lineas: { nombre: string; precio: number; cantidad: number }[];
}

const FINALES = ['Entregado', 'Cancelado'];

// El estado que sigue, o '' si el pedido ya está cerrado.
function siguiente(p: PedidoAdmin): string {
  switch (p.estado) {
    case 'Pendiente de pago': return 'Pagado';
    case 'Pagado': return 'En preparación';
    case 'En preparación': return p.modo === 'domicilio' ? 'En camino' : 'Listo para retirar';
    case 'Listo para retirar':
    case 'En camino': return 'Entregado';
    default: return '';
  }
}

// Cómo se ve cada estado (siempre va escrito, el color solo acompaña).
function claseDeEstado(estado: string): string {
  if (estado === 'Entregado') return 'is-entregado';
  if (estado === 'Cancelado') return 'is-cancelado';
  if (estado === 'Listo para retirar' || estado === 'En camino') return 'is-espera';
  return 'is-abierto';
}

@Component({
  selector: 'li[app-pedido-admin]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Confirma],
  host: { class: 'admin-pedido' },
  template: `
    <div class="admin-pedido-cabeza">
      <h3 class="admin-pedido-numero">{{ p().numero }}</h3>
      <span [class]="'admin-estado ' + claseDeEstado(p().estado)">{{ p().estado }}</span>
      <span class="admin-pedido-total">{{ dinero(+p().total) }}</span>
    </div>
    <p class="admin-pedido-quien">
      <strong>{{ p().cliente }}</strong> · <a [href]="'tel:' + p().celular">{{ p().celular }}</a> · <span class="admin-fecha">{{ fecha() }}</span>
    </p>
    <p class="admin-pedido-entrega">
      {{ p().modo === 'domicilio' ? 'A domicilio: ' + (p().direccion || 'sin dirección') : 'Para retirar en el local' }} · {{ p().metodo }}
    </p>
    <ul class="admin-pedido-lineas" [attr.aria-label]="'Lo que lleva el pedido ' + p().numero + ', ' + unidades() + (unidades() === 1 ? ' unidad' : ' unidades')">
      @for (l of p().lineas; track l.nombre) {
        <li><span>{{ l.cantidad }} × {{ l.nombre }}</span><span>{{ dinero(+l.precio * l.cantidad) }}</span></li>
      }
    </ul>
    @if (sigue() && !pregunta()) {
      <div class="admin-acciones">
        <button #avanzar class="cuenta-pedido-otra admin-avanzar" type="button" [attr.aria-disabled]="api.trabajando() || null"
                [attr.aria-label]="'Pasar a «' + sigue() + '» el pedido ' + p().numero"
                (click)="sigue() === 'Entregado' ? armar('Entregado') : cambiar(sigue())">Pasar a «{{ sigue() }}»</button>
        <button #cancelar class="admin-cancelar" type="button" [attr.aria-disabled]="api.trabajando() || null"
                [attr.aria-label]="'Cancelar pedido ' + p().numero" (click)="armar('Cancelado')">Cancelar pedido</button>
      </div>
    }
    @if (pregunta(); as estado) {
      <app-confirma [etiqueta]="(estado === 'Cancelado' ? 'Confirmar la cancelación del pedido ' : 'Confirmar la entrega del pedido ') + p().numero" [peligro]="estado === 'Cancelado'"
                    [trabajando]="api.trabajando()" (confirmar)="cambiar(estado)" (dejar)="dejar($event)"
                    [texto]="estado === 'Cancelado' ? '¿Cancelar el pedido ' + p().numero + '? No se puede deshacer.' : '¿Marcar el pedido ' + p().numero + ' como entregado? No se puede deshacer.'"
                    [si]="estado === 'Cancelado' ? 'Sí, cancelar el ' + p().numero : 'Sí, entregado'" />
    }
    @if (api.error()) { <p class="admin-error" role="alert">{{ api.error() }}</p> }
  `,
})
export class PedidoAdminItem {
  readonly p = input.required<PedidoAdmin>();
  readonly cambio = output<PedidoAdmin>();

  protected readonly api = new Llamada();
  protected readonly pregunta = signal<string | null>(null);
  protected readonly sigue = computed(() => siguiente(this.p()));
  protected readonly unidades = computed(() => this.p().lineas.reduce((s, l) => s + l.cantidad, 0));
  protected readonly fecha = computed(() => marcaBonita(new Date(this.p().fecha)));
  protected readonly dinero = dinero;
  protected readonly claseDeEstado = claseDeEstado;

  private readonly avisos = inject(AvisosService);
  private readonly injector = inject(Injector);
  private readonly avanzar = viewChild<ElementRef<HTMLElement>>('avanzar');
  private readonly cancelar = viewChild<ElementRef<HTMLElement>>('cancelar');

  protected armar(estado: string): void {
    if (this.api.trabajando()) return;
    this.pregunta.set(estado);
    const n = this.p().numero;
    this.avisos.avisar(estado === 'Cancelado'
      ? `¿Cancelar el pedido ${n}? Pulsa «Sí, cancelar» para confirmar o Escape para dejarlo.`
      : `¿Marcar el pedido ${n} como entregado? Pulsa «Sí, entregado» para confirmar o Escape para dejarlo.`);
  }

  // Al dejarlo (Escape, "No" o el tiempo) el foco vuelve al botón que lo armó.
  protected dejar(volver: boolean): void {
    const estado = this.pregunta();
    this.pregunta.set(null);
    if (volver) enfocarLuego(this.injector, () => (estado === 'Cancelado' ? this.cancelar() : this.avanzar()));
  }

  protected async cambiar(estado: string): Promise<void> {
    if (this.api.trabajando()) return;
    this.pregunta.set(null);
    const hecho = await this.api.hacer<Partial<PedidoAdmin>>(`/admin/pedidos/${this.p().numero}`, 'PUT', { estado });
    if (!hecho) return;
    this.cambio.emit({ ...this.p(), ...hecho.datos });
    this.avisos.avisar(`El pedido ${this.p().numero} pasó a ${estado}.`);
  }
}

@Component({
  selector: 'app-admin-pedidos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Seccion, PedidoAdminItem],
  template: `
    <app-seccion id="admin-pedidos" titulo="Pedidos" que="los pedidos" [carga]="carga">
      <div class="admin-filtros" role="group" aria-label="Qué pedidos ver">
        <button type="button" class="admin-filtro" [attr.aria-pressed]="ver() === 'atender'" (click)="elegir('atender')">Por atender</button>
        <button type="button" class="admin-filtro" [attr.aria-pressed]="ver() === 'todos'" (click)="elegir('todos')">Todos (últimos 100)</button>
      </div>
      <!-- Lo último que se hizo queda a la vista hasta cerrarlo o hacer otra
           cosa: un pedido entregado o cancelado sale de "Por atender" y, sin
           esto, solo desaparecía. -->
      @if (hecho()) {
        <p class="admin-hecho" role="status">{{ hecho() }}
          <button type="button" class="admin-no" (click)="hecho.set('')">Cerrar</button>
        </p>
      }
      @if (lista().length) {
        <ul class="admin-pedidos">
          @for (p of lista(); track p.numero) { <li app-pedido-admin [p]="p" (cambio)="cambiado($event)"></li> }
        </ul>
      } @else {
        <p class="admin-vacio">{{ ver() === 'todos' ? 'Todavía no hay pedidos.' : 'No hay pedidos por atender.' }}</p>
      }
    </app-seccion>
  `,
})
export class PedidosAdmin {
  protected readonly carga = cargar<PedidoAdmin[]>('/admin/pedidos', 'pedidos');
  protected readonly ver = signal<'atender' | 'todos'>('atender');
  private readonly todos = computed(() => this.carga.datos() ?? []);
  private readonly abiertos = computed(() => this.todos().filter((p) => !FINALES.includes(p.estado)));
  protected readonly lista = computed(() => (this.ver() === 'todos' ? this.todos() : this.abiertos()));

  private readonly avisos = inject(AvisosService);
  private readonly injector = inject(Injector);
  private readonly seccion = viewChild.required(Seccion);
  private readonly estados = inject(EstadosPanel);
  private readonly panel = inject(PanelService);
  protected readonly hecho = signal('');

  protected elegir(cual: 'atender' | 'todos'): void {
    this.ver.set(cual);
    const n = this.lista().length;
    this.avisos.avisar(`Mostrando ${n} ${n === 1 ? 'pedido' : 'pedidos'}.`);
  }

  // Un pedido cerrado ya no tiene botones (y en "Por atender" ni siquiera
  // está): el foco va al título de la sección.
  protected cambiado(nuevo: PedidoAdmin): void {
    this.carga.ponerDatos(this.todos().map((p) => (p.numero === nuevo.numero ? nuevo : p)));
    this.hecho.set(`El pedido ${nuevo.numero} pasó a ${nuevo.estado}.${FINALES.includes(nuevo.estado) ? ' Está en «Todos».' : ''}`);
    // Los números del menú ("13 por entregar") se ponen al día.
    void this.estados.cargar(this.panel.secciones().map((x) => x.id));
    if (FINALES.includes(nuevo.estado)) afterNextRender(() => this.seccion().enfocar(), { injector: this.injector });
  }
}
