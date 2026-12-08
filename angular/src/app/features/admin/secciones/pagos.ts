import { ChangeDetectionStrategy, Component, ElementRef, Injector, OnInit, afterNextRender, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { dinero } from '../../../core/catalogo/producto';
import { marcaBonita } from '../../../core/pedido/pedido';
import { AvisosService } from '../../../core/avisos.service';
import { Llamada, aNumero, cargar, dia, enfocarLuego } from '../comun/admin';
import { Confirma } from '../comun/confirma';
import { claseEstado, documentoClaro, numeroDe } from '../comun/inventario';
import { Seccion } from '../comun/seccion';
import { limpiarLinea } from '../../../shared/formularios/validadores';

// ---- Panel, Pagos: lo que se le debe a cada proveedor -------------------------------------------
// Lo pide el SRS de inventario (R2). Cada recepción recibida deja una orden
// de pago por lo que llegó, con su IVA, que vence a los días de crédito del
// proveedor. Aquí se ve lo que falta pagar y lo vencido, y se registra cada
// pago (abono) desde caja o bancos: la orden pasa de Pendiente a Parcial y a
// Pagado. Un pago no se deshace (deja su asiento), por eso pide confirmar; la
// base no deja pagar más de lo que falta.

interface Abono { codigo: string; fecha: string; monto: number; cuenta: string; referencia: string | null; hizo: string; }
interface OrdenPago {
  codigo: string; orden: string; recepcion: string; proveedor: string; fecha: string; vence: string;
  subtotal: number; iva: number; total: number; pagado: number; saldo: number; estado: string; vencida: boolean; abonos: Abono[];
}
interface Cuenta { codigo: string; numero: string; nombre: string; }
interface DatosPagos { ordenes: OrdenPago[]; porPagar: number; vencido: number; cuentas: Cuenta[]; }

const montoBueno = (t: string) => /^\d{1,8}([.,]\d{1,2})?$/.test(t.trim()) && aNumero(t) > 0;

@Component({
  selector: 'li[app-orden-pago]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, Confirma],
  host: { class: 'admin-material' },
  template: `
    <div class="admin-material-cabeza">
      <h3 class="admin-proveedor-nombre" [title]="p().codigo">{{ documentoClaro(p().codigo) }}</h3>
      <span [class]="'admin-estado ' + claseEstado(p().estado)">{{ p().estado }}</span>
      @if (p().vencida) { <span class="admin-agotado">Vencida</span> }
      <span class="admin-pedido-total">{{ dinero(+p().total) }}</span>
    </div>
    <p class="admin-material-datos">
      {{ p().proveedor }} · orden de compra {{ numeroDe(p().orden) }} · recepción {{ numeroDe(p().recepcion) }}
      <br />Subtotal {{ dinero(+p().subtotal) }} + IVA {{ dinero(+p().iva) }} · vence el {{ dia(p().vence) }}
      @if (+p().pagado > 0) { <br />Pagado {{ dinero(+p().pagado) }} · falta {{ dinero(+p().saldo) }} }
    </p>
    @if (p().abonos.length) {
      <ul class="admin-lista admin-abonos" [attr.aria-label]="'Pagos de la orden de pago ' + numeroDe(p().codigo)">
        @for (a of p().abonos; track a.codigo) {
          <li><span>{{ a.cuenta }}{{ a.referencia ? ' · ' + a.referencia : '' }}<small><span [title]="a.codigo">{{ documentoClaro(a.codigo) }}</span> · {{ a.hizo }} · {{ marca(a.fecha) }}</small></span>
            <strong>{{ dinero(+a.monto) }}</strong></li>
        }
      </ul>
    }
    @if (+p().saldo > 0) {
      @if (!abierto()) {
        <button #pagar class="cuenta-pedido-otra admin-guardar" type="button" [attr.aria-label]="'Registrar un pago de la orden de pago ' + numeroDe(p().codigo)" (click)="abrir()">Registrar pago</button>
      } @else {
        <form class="admin-campos admin-vende-form" [formGroup]="form" (ngSubmit)="armar()" (input)="api.error.set('')" (change)="api.error.set('')" novalidate
              [attr.aria-label]="'Pago de la orden de pago ' + numeroDe(p().codigo)">
          <label class="admin-campo"><span>Monto</span>
            <span class="admin-precio-caja"><span aria-hidden="true">$</span>
              <input #monto type="text" inputmode="decimal" autocomplete="off" formControlName="monto"
                     [attr.aria-invalid]="(api.error() && !montoBueno(form.controls.monto.value)) || null" /></span>
          </label>
          <label class="admin-campo"><span>Sale de</span>
            <select formControlName="cuenta">@for (c of cuentas(); track c.codigo) { <option [value]="c.codigo">{{ c.nombre }}</option> }</select>
          </label>
          <label class="admin-campo"><span>Referencia (opcional)</span><input type="text" autocomplete="off" formControlName="referencia" placeholder="Transferencia o cheque" /></label>
          @if (!pregunta()) {
            <div class="admin-acciones admin-ancho">
              <button class="cuenta-pedido-otra admin-guardar" type="submit" [attr.aria-disabled]="api.trabajando() || null">Pagar</button>
              <button class="admin-ver-mov" type="button" (click)="cerrar()">Cancelar</button>
            </div>
          }
        </form>
        @if (pregunta()) {
          <app-confirma [etiqueta]="'Confirmar el pago de la orden de pago ' + numeroDe(p().codigo)" no="No, dejarlo" [trabajando]="api.trabajando()"
                        [texto]="'¿Pagar ' + dinero(aNumero(form.controls.monto.value)) + ' de la orden de pago ' + numeroDe(p().codigo) + ' desde ' + nombreCuenta() + '? No se deshace.'"
                        [si]="'Sí, pagar ' + dinero(aNumero(form.controls.monto.value))" (confirmar)="pagar()" (dejar)="dejar($event)" />
        }
      }
    }
    @if (api.error()) { <p class="admin-error" role="alert">{{ api.error() }}</p> }
  `,
})
export class OrdenPagoItem implements OnInit {
  protected readonly documentoClaro = documentoClaro;
  protected readonly numeroDe = numeroDe;
  readonly p = input.required<OrdenPago>();
  readonly cuentas = input.required<Cuenta[]>();
  readonly pagada = output<OrdenPago>();

  protected readonly api = new Llamada();
  protected readonly abierto = signal(false);
  protected readonly pregunta = signal(false);
  protected readonly form = new FormGroup({
    monto: new FormControl('', { nonNullable: true }),
    cuenta: new FormControl('', { nonNullable: true }),
    referencia: new FormControl('', { nonNullable: true }),
  });
  protected readonly nombreCuenta = () => this.cuentas().find((c) => c.codigo === this.form.controls.cuenta.value)?.nombre ?? '';
  protected readonly dinero = dinero;
  protected readonly dia = dia;
  protected readonly aNumero = aNumero;
  protected readonly montoBueno = montoBueno;
  protected readonly claseEstado = claseEstado;
  protected readonly marca = (f: string) => marcaBonita(new Date(f));
  private readonly avisos = inject(AvisosService);
  private readonly injector = inject(Injector);
  private readonly boton = viewChild<ElementRef<HTMLElement>>('pagar');
  private readonly monto = viewChild<ElementRef<HTMLElement>>('monto');

  ngOnInit(): void {
    this.form.controls.cuenta.setValue(this.cuentas()[0]?.codigo ?? '');
  }

  protected abrir(): void {
    this.form.controls.monto.setValue(Number(this.p().saldo).toFixed(2));
    this.abierto.set(true);
    enfocarLuego(this.injector, () => this.monto());
  }

  protected cerrar(): void {
    this.abierto.set(false);
    this.pregunta.set(false);
    this.api.error.set('');
    enfocarLuego(this.injector, () => this.boton());
  }

  protected armar(): void {
    const v = this.form.getRawValue();
    if (!montoBueno(v.monto)) { this.api.error.set('El monto tiene que ser mayor que 0 (hasta 2 decimales).'); return; }
    if (aNumero(v.monto) > Number(this.p().saldo)) { this.api.error.set(`De ${this.p().codigo} solo faltan ${dinero(+this.p().saldo)}.`); return; }
    this.pregunta.set(true);
  }

  protected dejar(volver: boolean): void {
    this.pregunta.set(false);
    if (volver) enfocarLuego(this.injector, () => this.monto());
  }

  protected async pagar(): Promise<void> {
    const v = this.form.getRawValue();
    const hecho = await this.api.hacer<OrdenPago>(`/admin/pagos/${this.p().codigo}`, 'POST',
      { monto: String(aNumero(v.monto)), cuenta: v.cuenta, referencia: limpiarLinea(v.referencia) });
    this.pregunta.set(false);
    if (!hecho) return;
    this.abierto.set(false);
    this.form.controls.referencia.setValue('');
    this.pagada.emit(hecho.datos);
    this.avisos.avisar(`Pagaste ${dinero(aNumero(v.monto))} de la orden de pago ${numeroDe(this.p().codigo)}: queda ${hecho.datos.estado.toLowerCase()}.`);
  }
}

@Component({
  selector: 'app-admin-pagos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Seccion, OrdenPagoItem],
  template: `
    <app-seccion id="admin-pagos" titulo="Pagos" que="las órdenes de pago" [carga]="carga">
      @if (carga.datos(); as d) {
        <dl class="admin-cifras">
          <div><dt>Por pagar</dt><dd>{{ dinero(+d.porPagar) }}</dd></div>
          <div [class.admin-cifra-urge]="+d.vencido > 0"><dt>Vencido</dt><dd>{{ dinero(+d.vencido) }}</dd></div>
          <div><dt>Órdenes por pagar</dt><dd>{{ porPagar().length }}</dd></div>
        </dl>
        <p class="admin-nota">Cada compra que se recibe en Bodega deja aquí una orden de pago por lo que llegó, con su IVA, que vence según las condiciones del proveedor. Las compras recibidas antes del 7 de diciembre de 2026 no tienen orden de pago: se registraron antes de que existiera esta sección.</p>
        <div class="admin-filtros" role="group" aria-label="Qué órdenes de pago ver">
          <button type="button" class="admin-filtro" [attr.aria-pressed]="ver() === 'porPagar'" (click)="ver.set('porPagar')">Por pagar ({{ porPagar().length }})</button>
          <button type="button" class="admin-filtro" [attr.aria-pressed]="ver() === 'todas'" (click)="ver.set('todas')">Todas ({{ d.ordenes.length }})</button>
        </div>
        @if (lista().length) {
          <ul class="admin-materiales">
            @for (p of lista(); track p.codigo) { <li app-orden-pago [p]="p" [cuentas]="d.cuentas" (pagada)="pagada($event)"></li> }
          </ul>
        } @else {
          <p class="admin-vacio">{{ ver() === 'porPagar' ? 'No se le debe nada a ningún proveedor.' : 'Todavía no hay órdenes de pago: aparecen al recibir una compra.' }}</p>
        }
      }
    </app-seccion>
  `,
})
export class PagosAdmin {
  protected readonly carga = cargar<DatosPagos>('/admin/pagos');
  protected readonly ver = signal<'porPagar' | 'todas'>('porPagar');
  protected readonly porPagar = computed(() => this.carga.datos()?.ordenes.filter((o) => o.estado !== 'Pagado') ?? []);
  protected readonly lista = computed(() => (this.ver() === 'porPagar' ? this.porPagar() : this.carga.datos()?.ordenes ?? []));
  protected readonly dinero = dinero;
  private readonly seccion = viewChild.required(Seccion);
  private readonly injector = inject(Injector);

  // Lo pagado cambia los totales de arriba: se piden otra vez sin tapar la
  // pantalla. Si la orden sale de la lista (quedó pagada), el foco va al título.
  protected pagada(p: OrdenPago): void {
    const d = this.carga.datos()!;
    this.carga.ponerDatos({ ...d, ordenes: d.ordenes.map((x) => (x.codigo === p.codigo ? p : x)) });
    void this.carga.refrescar(true);
    if (p.estado === 'Pagado' && this.ver() === 'porPagar') afterNextRender(() => this.seccion().enfocar(), { injector: this.injector });
  }
}
