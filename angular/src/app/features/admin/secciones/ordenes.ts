import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, Injector, OnInit, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, FormRecord, ReactiveFormsModule } from '@angular/forms';
import { dinero } from '../../../core/catalogo/producto';
import { AvisosService } from '../../../core/avisos.service';
import { Llamada, aNumero, cargar, dia, enfocarLuego, numero } from '../comun/admin';
import { Cargando } from '../comun/seccion';
import { Confirma } from '../comun/confirma';
import { limpiarLinea } from '../../../shared/formularios/validadores';

// ---- Panel, Compras: las órdenes de compra -----------------------------------------------
// Como frontend/src/admin/Ordenes.jsx. Segundo paso del flujo de compras: una
// orden se arma con lo que vende un proveedor activo (la base copia el precio
// y el IVA de ese momento), nace abierta y se aprueba o se anula. Aprobarla
// crea la recepción pendiente para bodega y el asiento de contabilidad, así
// que no se deshace y pide confirmar. Una orden aprobada ya no se anula.

export interface ProveedorAdmin {
  codigo: string; razonSocial: string; activo: boolean; tipo: string; identificacion: string; canton: string;
  correo: string; celular?: string; telefono?: string; direccion: string;
  materiales: { codigo: string; nombre: string; unidad: string; precio: number; dias: number }[];
}
interface Orden {
  codigo: string; estado: string; proveedor: string; entrega: string; observacion?: string;
  recepcion?: { estado: string } | null;
  subtotal: number; iva: number; total: number;
  lineas: { codigo: string; nombre: string; unidad: string; cantidad: number; precio: number; recibido: number }[];
}

// AAAA-MM-DD de hoy más n días, en la hora de quien mira.
function fechaEn(n: number): string {
  const d = new Date(Date.now() + n * 864e5);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const claseDe = (estado: string) => (estado === 'Anulada' ? 'is-cancelado' : estado === 'Aprobada' ? 'is-espera' : 'is-abierto');

@Component({
  selector: 'app-nueva-orden',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  template: `
    <form class="admin-formulario" [formGroup]="form" (ngSubmit)="crear()" (input)="api.error.set('')" (change)="api.error.set('')"
          novalidate aria-labelledby="admin-nueva-orden">
      <h3 id="admin-nueva-orden" class="admin-subtitulo">Nueva orden de compra</h3>
      <div class="admin-campos">
        <label class="admin-campo"><span>Proveedor</span>
          <select formControlName="proveedor">
            @for (p of proveedores(); track p.codigo) { <option [value]="p.codigo">{{ p.razonSocial }}</option> }
          </select>
        </label>
        <label class="admin-campo"><span>Fecha de entrega</span><input type="date" [min]="hoy" formControlName="entrega" /></label>
        <label class="admin-campo admin-ancho"><span>Observación (opcional)</span><input type="text" autocomplete="off" formControlName="observacion" /></label>
      </div>
      <fieldset class="admin-lineas">
        <legend>Cuánto pedir (deja en blanco lo que no pidas)</legend>
        @for (m of elegido().materiales; track m.codigo) {
          <label class="admin-campo admin-linea-oc">
            <span>{{ m.nombre }}<small>{{ dinero(+m.precio) }} por {{ m.unidad }} sin IVA</small></span>
            <span class="admin-precio-caja">
              <input type="text" inputmode="decimal" [formControl]="cantidades.controls[m.codigo]" [attr.aria-label]="'Cantidad de ' + m.nombre + ' en ' + m.unidad" />
              <span aria-hidden="true">{{ m.unidad }}</span>
            </span>
          </label>
        }
      </fieldset>
      <p class="admin-nota">Subtotal sin IVA: <strong>{{ dinero(subtotal()) }}</strong>. El IVA se suma al crear la orden.</p>
      @if (api.error()) { <p class="admin-error" role="alert">{{ api.error() }}</p> }
      <div class="admin-acciones">
        <button class="cuenta-pedido-otra admin-guardar" type="submit" [attr.aria-disabled]="api.trabajando() || null">{{ api.trabajando() ? 'Creando…' : 'Crear orden' }}</button>
        <button class="admin-ver-mov" type="button" (click)="cerrar.emit()">Cancelar</button>
      </div>
    </form>
  `,
})
export class NuevaOrden implements OnInit {
  readonly proveedores = input.required<ProveedorAdmin[]>();
  readonly creada = output<Orden>();
  readonly cerrar = output();

  protected readonly api = new Llamada();
  protected readonly hoy = fechaEn(0);
  protected readonly form = new FormGroup({
    proveedor: new FormControl('', { nonNullable: true }),
    entrega: new FormControl(fechaEn(3), { nonNullable: true }),
    observacion: new FormControl('', { nonNullable: true }),
  });
  // Una casilla por material del proveedor elegido; se rehacen al cambiarlo.
  protected readonly cantidades = new FormRecord<FormControl<string>>({});
  private readonly proveedor = signal('');
  protected readonly elegido = computed(() => this.proveedores().find((p) => p.codigo === this.proveedor()) ?? this.proveedores()[0]);
  protected readonly dinero = dinero;
  private readonly avisos = inject(AvisosService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroy = inject(DestroyRef);

  ngOnInit(): void {
    this.elegir(this.proveedores()[0].codigo);
    this.form.controls.proveedor.setValue(this.proveedor());
    this.form.controls.proveedor.valueChanges.pipe(takeUntilDestroyed(this.destroy)).subscribe((c) => this.elegir(c));
  }

  private elegir(codigo: string): void {
    this.proveedor.set(codigo);
    for (const k of Object.keys(this.cantidades.controls)) this.cantidades.removeControl(k);
    for (const m of this.elegido().materiales) this.cantidades.addControl(m.codigo, new FormControl('', { nonNullable: true }));
  }

  protected subtotal(): number {
    return this.elegido().materiales.reduce((s, m) => {
      const c = aNumero(this.cantidades.controls[m.codigo]?.value ?? '');
      return Number.isFinite(c) && c > 0 ? s + c * Number(m.precio) : s;
    }, 0);
  }

  protected async crear(): Promise<void> {
    const v = this.form.getRawValue();
    const lineas = this.elegido().materiales
      .map((m) => ({ material: m.codigo, cantidad: (this.cantidades.controls[m.codigo]?.value ?? '').trim().replace(',', '.') }))
      .filter((l) => l.cantidad !== '');
    const hecho = await this.api.hacer<Orden>('/admin/ordenes', 'POST',
      { proveedor: v.proveedor, entrega: v.entrega, observacion: limpiarLinea(v.observacion), lineas });
    if (!hecho) {
      if (this.api.error()) this.host.nativeElement.querySelector<HTMLElement>('input, select')?.focus();
      return;
    }
    this.creada.emit(hecho.datos);
    this.avisos.avisar(`Creaste la orden ${hecho.datos.codigo}. Falta aprobarla.`);
  }
}

@Component({
  selector: 'li[app-orden]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Confirma],
  host: { class: 'admin-material' },
  template: `
    <div class="admin-material-cabeza">
      <h4 class="admin-proveedor-nombre">{{ o().codigo }}</h4>
      <span [class]="'admin-estado ' + claseDe(o().estado)">{{ o().estado }}</span>
      <span class="admin-pedido-total">{{ dinero(+o().total) }}</span>
    </div>
    <p class="admin-material-datos">
      {{ o().proveedor }} · entrega el {{ dia(o().entrega) }}{{ o().recepcion ? ' · recepción ' + o().recepcion!.estado.toLowerCase() : '' }}
      @if (o().observacion) { <br />{{ o().observacion }} }
    </p>
    <ul class="admin-lista admin-orden-lineas" [attr.aria-label]="'Lo que pide la orden ' + o().codigo">
      @for (l of o().lineas; track l.codigo) {
        <li>
          <span>{{ l.nombre }}
            <small>{{ numero(l.cantidad) }} {{ l.unidad }} a {{ dinero(+l.precio) }}{{ o().estado === 'Aprobada' ? ' · recibido ' + numero(l.recibido) : '' }}</small>
          </span>
          <strong>{{ dinero(+l.cantidad * +l.precio) }}</strong>
        </li>
      }
    </ul>
    <p class="admin-nota">Subtotal {{ dinero(+o().subtotal) }} + IVA {{ dinero(+o().iva) }} = {{ dinero(+o().total) }}</p>
    @if (o().estado === 'Abierta' && !pregunta()) {
      <div class="admin-acciones">
        <button #aprobar class="cuenta-pedido-otra admin-guardar" type="button" [attr.aria-disabled]="api.trabajando() || null"
                [attr.aria-label]="'Aprobar la orden ' + o().codigo" (click)="armar('Aprobada')">Aprobar</button>
        <button #anular class="admin-cancelar" type="button" [attr.aria-disabled]="api.trabajando() || null"
                [attr.aria-label]="'Anular la orden ' + o().codigo" (click)="armar('Anulada')">Anular</button>
      </div>
    }
    @if (pregunta(); as estado) {
      <app-confirma [etiqueta]="'Confirmar la orden ' + o().codigo" [peligro]="estado === 'Anulada'" no="No, dejarla"
                    [trabajando]="api.trabajando()" (confirmar)="cambiar(estado)" (dejar)="dejar($event)"
                    [texto]="estado === 'Aprobada' ? '¿Aprobar la orden ' + o().codigo + '? Pasa a bodega y a contabilidad, y ya no se anula.' : '¿Anular la orden ' + o().codigo + '? No se puede deshacer.'"
                    [si]="(estado === 'Aprobada' ? 'Sí, aprobar la ' : 'Sí, anular la ') + o().codigo" />
    }
    @if (api.error()) { <p class="admin-error" role="alert">{{ api.error() }}</p> }
  `,
})
export class OrdenItem {
  readonly o = input.required<Orden>();
  readonly cambio = output<Orden>();

  protected readonly api = new Llamada();
  protected readonly pregunta = signal<'Aprobada' | 'Anulada' | null>(null);
  protected readonly dinero = dinero;
  protected readonly numero = numero;
  protected readonly dia = dia;
  protected readonly claseDe = claseDe;
  private readonly avisos = inject(AvisosService);
  private readonly injector = inject(Injector);
  private readonly aprobar = viewChild<ElementRef<HTMLElement>>('aprobar');
  private readonly anular = viewChild<ElementRef<HTMLElement>>('anular');

  protected armar(estado: 'Aprobada' | 'Anulada'): void {
    if (this.api.trabajando()) return;
    this.pregunta.set(estado);
    this.avisos.avisar(`¿${estado === 'Aprobada' ? 'Aprobar' : 'Anular'} la orden ${this.o().codigo}? Pulsa «Sí» para confirmar o Escape para dejarla.`);
  }

  protected dejar(volver: boolean): void {
    const estado = this.pregunta();
    this.pregunta.set(null);
    if (volver) enfocarLuego(this.injector, () => (estado === 'Anulada' ? this.anular() : this.aprobar()));
  }

  protected async cambiar(estado: string): Promise<void> {
    if (this.api.trabajando()) return;
    this.pregunta.set(null);
    const hecho = await this.api.hacer<Orden>(`/admin/ordenes/${this.o().codigo}`, 'PUT', { estado });
    if (!hecho) return;
    this.cambio.emit(hecho.datos);
    this.avisos.avisar(`La orden ${this.o().codigo} quedó ${estado.toLowerCase()}.`);
  }
}

@Component({
  selector: 'app-ordenes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Cargando, NuevaOrden, OrdenItem],
  template: `
    <h3 class="admin-subtitulo">Órdenes de compra</h3>
    @if (carga.fase() !== 'listo') {
      <app-cargando [carga]="carga" que="las órdenes de compra" (reintentar)="carga.recargar()" />
    } @else {
      @if (!sirven().length) {
        <p class="admin-nota">Para hacer una orden hace falta un proveedor activo que venda algo: ponle «Lo que vende» arriba.</p>
      } @else if (nueva()) {
        <app-nueva-orden [proveedores]="sirven()" (cerrar)="cerrar()" (creada)="creada($event)" />
      } @else {
        <button #boton class="cuenta-pedido-otra admin-guardar" type="button" (click)="nueva.set(true)">Nueva orden</button>
      }
      @if (ordenes().length) {
        <ul class="admin-materiales">
          @for (o of ordenes(); track o.codigo) { <li app-orden [o]="o" (cambio)="cambiada($event)"></li> }
        </ul>
      } @else {
        <p class="admin-vacio">Todavía no hay órdenes de compra.</p>
      }
    }
  `,
})
export class Ordenes {
  readonly proveedores = input.required<ProveedorAdmin[]>();

  protected readonly carga = cargar<Orden[]>('/admin/ordenes', 'ordenes');
  protected readonly nueva = signal(false);
  // Solo se le pide a un proveedor activo que venda algo.
  protected readonly sirven = computed(() => this.proveedores().filter((p) => p.activo && p.materiales.length));
  protected readonly ordenes = computed(() => this.carga.datos() ?? []);
  private readonly boton = viewChild<ElementRef<HTMLElement>>('boton');
  private readonly injector = inject(Injector);

  protected cerrar(): void {
    this.nueva.set(false);
    enfocarLuego(this.injector, () => this.boton());
  }

  protected creada(o: Orden): void {
    this.carga.ponerDatos([o, ...this.ordenes()]);
    this.cerrar();
  }

  protected cambiada(n: Orden): void {
    this.carga.ponerDatos(this.ordenes().map((x) => (x.codigo === n.codigo ? n : x)));
  }
}
