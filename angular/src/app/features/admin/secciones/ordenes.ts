import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, Injector, OnInit, afterNextRender, computed, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, FormRecord, ReactiveFormsModule } from '@angular/forms';
import { pedirApi } from '../../../core/api';
import { dinero } from '../../../core/catalogo/producto';
import { AvisosService } from '../../../core/avisos.service';
import { Llamada, aNumero, cargar, dia, enfocarLuego, numero } from '../comun/admin';
import { Cargando } from '../comun/seccion';
import { Confirma } from '../comun/confirma';
import { cantidadBuena, claseEstado, condiciones, precioBueno, cant, costo, documentoClaro, numeroDe } from '../comun/inventario';
import { limpiarLinea } from '../../../shared/formularios/validadores';
import { NuevoProveedor } from './nuevo-proveedor';

// ---- Panel, Compras: las órdenes de compra -----------------------------------------------
// Como frontend/src/admin/Ordenes.jsx, con lo del SRS de inventario. Una
// orden se arma para un proveedor activo (o uno que se crea ahí mismo): trae
// escrito el precio de referencia de lo que vende, que se puede cambiar, y se
// le puede agregar un material que todavía no vende poniéndole precio (pasa a
// lo que vende). Precios sin IVA; la base suma el IVA de cada material. Nace
// en Borrador y se aprueba (Emitida) o se anula (Cancelada). Aprobarla solo
// la manda a bodega: el inventario, el asiento y la orden de pago se hacen al
// recibir, por lo que llega (Recibida parcialmente o totalmente). Si lo que
// falta ya no va a llegar, se cancela lo pendiente.

export interface ProveedorAdmin {
  codigo: string; razonSocial: string; activo: boolean; tipo: string; identificacion: string; canton: string; cantonCodigo?: string; diasCredito: number;
  correo: string; celular?: string; telefono?: string; direccion: string;
  materiales: { codigo: string; nombre: string; unidad: string; precio: number; dias: number }[];
}
interface MaterialCompra { codigo: string; nombre: string; unidad: string; }
interface Orden {
  codigo: string; estado: string; estadoCompra: string; proveedor: string; proveedorCodigo: string; entrega: string; observacion?: string; diasCredito: number;
  recepcion?: { estado: string } | null;
  pendiente: string | null;
  pagos: { codigo: string; total: number; saldo: number; estado: string; vence: string }[];
  subtotal: number; iva: number; total: number;
  lineas: { codigo: string; nombre: string; unidad: string; cantidad: number; precio: number; recibido: number }[];
}

// AAAA-MM-DD de hoy más n días, en la hora de quien mira.
function fechaEn(n: number): string {
  const d = new Date(Date.now() + n * 864e5);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

@Component({
  selector: 'app-nueva-orden',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, NuevoProveedor, RouterLink],
  template: `
    @if (otroProveedor()) {
      <app-nuevo-proveedor lugar="orden" [cantones]="cantones()" (creado)="proveedorNuevo($event)" (cerrar)="cerrarProveedor()" />
    }
    <form class="admin-formulario" [formGroup]="form" (ngSubmit)="crear()" (input)="api.error.set('')" (change)="api.error.set('')"
          novalidate aria-labelledby="admin-nueva-orden">
      <h3 id="admin-nueva-orden" class="admin-subtitulo">Nueva orden de compra</h3>
      <div class="admin-campos">
        <label class="admin-campo"><span>Proveedor</span>
          <select formControlName="proveedor">
            @for (p of lista(); track p.codigo) { <option [value]="p.codigo">{{ p.razonSocial }}</option> }
          </select>
          <small class="admin-ayuda">Paga: {{ condiciones(elegido().diasCredito) }}</small>
        </label>
        <label class="admin-campo"><span>Fecha de entrega</span><input type="date" [min]="hoy" formControlName="entrega" /></label>
        <label class="admin-campo admin-ancho"><span>Observación (opcional)</span><input type="text" autocomplete="off" formControlName="observacion" /></label>
      </div>
      <fieldset class="admin-lineas">
        <legend>Cuánto pedir y a qué precio (deja en blanco lo que no pidas)</legend>
        @for (m of lineas(); track m.codigo) {
          <div class="admin-campos admin-linea-oc">
            <label class="admin-campo"><span>{{ m.nombre }}<small>{{ m.precio === null ? 'todavía no lo vende: pon su precio' : 'referencia ' + costo(m.precio) + ' por ' + m.unidad }}</small></span>
              <span class="admin-precio-caja">
                <input type="text" inputmode="decimal" [formControl]="cantidades.controls[m.codigo]" [attr.aria-label]="'Cantidad de ' + m.nombre + ' en ' + m.unidad"
                       [attr.aria-invalid]="(api.error() && malaCantidad(m.codigo)) || null" />
                <span aria-hidden="true">{{ m.unidad }}</span>
              </span>
            </label>
            <label class="admin-campo"><span>Precio por {{ m.unidad }} sin IVA<span class="sr-only"> de {{ m.nombre }}</span></span>
              <span class="admin-precio-caja">
                <span aria-hidden="true">$</span>
                <input type="text" inputmode="decimal" [formControl]="precios.controls[m.codigo]"
                       [attr.aria-invalid]="(api.error() && malPrecio(m.codigo)) || null" />
              </span>
            </label>
          </div>
        }
      </fieldset>
      @if (otros().length) {
        <div class="admin-campos admin-vende-form">
          <label class="admin-campo"><span>Otro material</span>
            <select [formControl]="otro">
              @for (m of otros(); track m.codigo) { <option [value]="m.codigo">{{ m.nombre }} ({{ m.unidad }})</option> }
            </select>
          </label>
          <button class="admin-ver-mov" type="button" (click)="agregarOtro()">Agregar a la orden</button>
        </div>
      }
      <p class="admin-nota">Subtotal sin IVA: <strong>{{ dinero(subtotal()) }}</strong>. El IVA de cada material se suma al crear la orden.</p>
      @if (api.error()) {
        <p class="admin-error" role="alert">{{ api.error() }}
          @if (api.error().includes('ligada')) { <a routerLink="/admin/equipo">Ligar mi cuenta en Equipo</a> }
        </p>
      }
      <div class="admin-acciones">
        <button class="cuenta-pedido-otra admin-guardar" type="submit" [attr.aria-disabled]="api.trabajando() || null">{{ api.trabajando() ? 'Creando…' : 'Crear orden' }}</button>
        <button class="admin-ver-mov" type="button" [attr.aria-expanded]="otroProveedor()" (click)="otroProveedor.set(true)">Proveedor nuevo</button>
        <button class="admin-ver-mov" type="button" (click)="cerrar.emit()">Cancelar</button>
      </div>
    </form>
  `,
})
export class NuevaOrden implements OnInit {
  readonly proveedores = input.required<ProveedorAdmin[]>();
  readonly materiales = input.required<MaterialCompra[]>();
  readonly cantones = input.required<{ codigo: string; nombre: string }[]>();
  readonly creada = output<Orden>();
  readonly cerrar = output();
  readonly proveedorCreado = output<ProveedorAdmin>();

  protected readonly api = new Llamada();
  protected readonly hoy = fechaEn(0);
  protected readonly form = new FormGroup({
    proveedor: new FormControl('', { nonNullable: true }),
    entrega: new FormControl(fechaEn(3), { nonNullable: true }),
    observacion: new FormControl('', { nonNullable: true }),
  });
  // Cantidad y precio por material de la orden; se rehacen al cambiar de proveedor.
  protected readonly cantidades = new FormRecord<FormControl<string>>({});
  protected readonly precios = new FormRecord<FormControl<string>>({});
  protected readonly otro = new FormControl('', { nonNullable: true });
  protected readonly otroProveedor = signal(false);
  private readonly proveedor = signal('');
  // Los que se crean aquí mismo, hasta que la lista de arriba los traiga.
  private readonly propios = signal<ProveedorAdmin[]>([]);
  protected readonly lista = computed(() => [...this.proveedores(), ...this.propios().filter((p) => !this.proveedores().some((x) => x.codigo === p.codigo))]);
  protected readonly elegido = computed(() => this.lista().find((p) => p.codigo === this.proveedor()) ?? this.lista()[0]);
  // Lo que no vende y se agregó a mano (sin precio de referencia).
  private readonly extra = signal<string[]>([]);
  protected readonly lineas = computed(() => [
    ...this.elegido().materiales.map((m) => ({ codigo: m.codigo, nombre: m.nombre, unidad: m.unidad, precio: m.precio as number | null })),
    ...this.extra().map((c) => this.materiales().find((m) => m.codigo === c)!).filter(Boolean).map((m) => ({ ...m, precio: null as number | null })),
  ]);
  protected readonly otros = computed(() => this.materiales().filter((m) => !this.lineas().some((l) => l.codigo === m.codigo)));
  protected readonly dinero = dinero;
  // El precio de compra con los decimales que tenga (40.8233), no redondeado a centavos.
  protected readonly costo = costo;
  protected readonly condiciones = condiciones;
  private readonly avisos = inject(AvisosService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroy = inject(DestroyRef);
  private readonly injector = inject(Injector);

  ngOnInit(): void {
    this.elegir(this.lista()[0].codigo);
    this.form.controls.proveedor.setValue(this.proveedor());
    this.form.controls.proveedor.valueChanges.pipe(takeUntilDestroyed(this.destroy)).subscribe((c) => this.elegir(c));
  }

  private elegir(codigo: string): void {
    this.proveedor.set(codigo);
    this.extra.set([]);
    for (const k of Object.keys(this.cantidades.controls)) { this.cantidades.removeControl(k); this.precios.removeControl(k); }
    for (const m of this.elegido().materiales) this.sumarLinea(m.codigo, String(Number(m.precio)));
    this.otro.setValue(this.otros()[0]?.codigo ?? '');
  }

  private sumarLinea(codigo: string, precio: string): void {
    this.cantidades.addControl(codigo, new FormControl('', { nonNullable: true }));
    this.precios.addControl(codigo, new FormControl(precio, { nonNullable: true }));
  }

  protected agregarOtro(): void {
    const c = this.otro.value;
    const m = this.materiales().find((x) => x.codigo === c);
    if (!m || this.lineas().some((l) => l.codigo === c)) return;
    this.sumarLinea(c, '');
    this.extra.set([...this.extra(), c]);
    this.otro.setValue(this.otros()[0]?.codigo ?? '');
    this.avisos.avisar(`Agregaste ${m.nombre}: pon cuánto pedir y su precio.`);
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLInputElement>(`input[aria-label="Cantidad de ${m.nombre} en ${m.unidad}"]`)?.focus(),
      { injector: this.injector });
  }

  protected proveedorNuevo(p: ProveedorAdmin): void {
    this.propios.set([...this.propios(), p]);
    this.proveedorCreado.emit(p);
    this.otroProveedor.set(false);
    this.form.controls.proveedor.setValue(p.codigo);
  }

  protected cerrarProveedor(): void {
    this.otroProveedor.set(false);
  }

  private texto = (r: FormRecord<FormControl<string>>, c: string) => (r.controls[c]?.value ?? '').trim();
  protected malaCantidad = (c: string) => this.texto(this.cantidades, c) !== '' && !cantidadBuena(this.texto(this.cantidades, c));
  protected malPrecio = (c: string) => this.texto(this.cantidades, c) !== '' && !precioBueno(this.texto(this.precios, c));

  protected subtotal(): number {
    return this.lineas().reduce((s, m) => {
      const c = aNumero(this.texto(this.cantidades, m.codigo));
      const p = aNumero(this.texto(this.precios, m.codigo));
      return Number.isFinite(c) && c > 0 && Number.isFinite(p) && p > 0 ? s + c * p : s;
    }, 0);
  }

  protected async crear(): Promise<void> {
    if (this.api.trabajando()) return;
    const v = this.form.getRawValue();
    const pedidas = this.lineas().filter((m) => this.texto(this.cantidades, m.codigo) !== '');
    const mala = pedidas.find((m) => this.malaCantidad(m.codigo) || this.malPrecio(m.codigo));
    if (!pedidas.length || mala) {
      this.api.error.set(!pedidas.length ? 'Pon cuánto pedir de al menos un material.'
        : this.malaCantidad(mala!.codigo) ? `La cantidad de ${mala!.nombre} tiene que ser mayor que 0 (hasta 2 decimales).`
        : `El precio de ${mala!.nombre} tiene que ser mayor que 0 y menor que 10000 (hasta 4 decimales), sin IVA.`);
      return;
    }
    const lineas = pedidas.map((m) => ({
      material: m.codigo,
      cantidad: this.texto(this.cantidades, m.codigo).replace(',', '.'),
      precio: this.texto(this.precios, m.codigo).replace(',', '.'),
    }));
    const hecho = await this.api.hacer<Orden>('/admin/ordenes', 'POST',
      { proveedor: v.proveedor, entrega: v.entrega, observacion: limpiarLinea(v.observacion), lineas });
    if (!hecho) {
      if (this.api.error()) this.host.nativeElement.querySelector<HTMLElement>('input, select')?.focus();
      return;
    }
    this.creada.emit(hecho.datos);
    this.avisos.avisar(`Creaste la orden ${numeroDe(hecho.datos.codigo)}. Falta aprobarla.`);
  }
}

@Component({
  selector: 'li[app-orden]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Confirma, ReactiveFormsModule],
  host: { class: 'admin-material' },
  template: `
    <div class="admin-material-cabeza">
      <h4 class="admin-proveedor-nombre" [title]="o().codigo">{{ documentoClaro(o().codigo) }}</h4>
      <span [class]="'admin-estado ' + claseEstado(o().estadoCompra || o().estado)">{{ o().estadoCompra || o().estado }}</span>
      <span class="admin-pedido-total">{{ dinero(+o().total) }}</span>
    </div>
    <p class="admin-material-datos">
      {{ o().proveedor }} · entrega el {{ dia(o().entrega) }} · paga: {{ condiciones(o().diasCredito).toLowerCase() }}{{ o().pendiente ? ' · falta recibir' : '' }}
      @if (o().observacion) { <br />{{ o().observacion }} }
    </p>
    <ul class="admin-lista admin-orden-lineas" [attr.aria-label]="'Lo que pide la orden ' + numeroDe(o().codigo)">
      @for (l of o().lineas; track l.codigo) {
        <li>
          <span>{{ l.nombre }}
            <small>{{ cant(l.cantidad, l.unidad) }} a {{ costo(l.precio) }}{{ o().estado === 'Aprobada' ? ' · recibido ' + numero(l.recibido) : '' }}</small>
          </span>
          <strong>{{ dinero(+l.cantidad * +l.precio) }}</strong>
        </li>
      }
    </ul>
    <p class="admin-nota">Subtotal {{ dinero(+o().subtotal) }} + IVA {{ dinero(+o().iva) }} = {{ dinero(+o().total) }}</p>
    @if (o().pagos.length) {
      <ul class="admin-lista admin-orden-pagos" [attr.aria-label]="'Órdenes de pago de la orden ' + numeroDe(o().codigo)">
        @for (p of o().pagos; track p.codigo) {
          <li>
            <span [title]="p.codigo">{{ documentoClaro(p.codigo) }}<small>vence el {{ dia(p.vence) }}{{ +p.saldo > 0 && +p.saldo < +p.total ? ' · falta ' + dinero(+p.saldo) : '' }}</small></span>
            <span [class]="'admin-estado ' + claseEstado(p.estado)">{{ p.estado }}</span>
            <strong>{{ dinero(+p.total) }}</strong>
          </li>
        }
      </ul>
    }
    @if (o().pendiente && !cancelando()) {
      <div class="admin-acciones">
        <button #cancelar class="admin-cancelar" type="button" [attr.aria-label]="'Ya no llega lo que falta de la orden ' + numeroDe(o().codigo)"
                (click)="cancelando.set(true)">Ya no llega lo que falta</button>
      </div>
    }
    @if (cancelando()) {
      <form class="admin-confirma" (ngSubmit)="cancelarPendiente()" (keydown.escape)="dejarCancelar()" novalidate
            [attr.aria-label]="'Cancelar lo que falta de la orden ' + numeroDe(o().codigo)">
        <label class="admin-campo admin-ancho"><span>¿Por qué ya no llega? Lo que falta de la orden {{ numeroDe(o().codigo) }} se cancela y no se paga.</span>
          <input #motivo type="text" autocomplete="off" [formControl]="motivoCancelar" />
        </label>
        <button class="admin-confirmar is-cancelar" type="submit" [attr.aria-disabled]="api.trabajando() || null">Sí, cancelar lo que falta</button>
        <button class="admin-no" type="button" (click)="dejarCancelar()">No, dejarlo</button>
      </form>
    }
    @if (o().estado === 'Abierta' && !pregunta()) {
      <div class="admin-acciones">
        <button #aprobar class="cuenta-pedido-otra admin-guardar" type="button" [attr.aria-disabled]="api.trabajando() || null"
                [attr.aria-label]="'Aprobar la orden ' + numeroDe(o().codigo)" (click)="armar('Aprobada')">Aprobar</button>
        <button #anular class="admin-cancelar" type="button" [attr.aria-disabled]="api.trabajando() || null"
                [attr.aria-label]="'Anular la orden ' + numeroDe(o().codigo)" (click)="armar('Anulada')">Anular</button>
      </div>
    }
    @if (pregunta(); as estado) {
      <app-confirma [etiqueta]="'Confirmar la orden ' + numeroDe(o().codigo)" [peligro]="estado === 'Anulada'" no="No, dejarla"
                    [trabajando]="api.trabajando()" (confirmar)="cambiar(estado)" (dejar)="dejar($event)"
                    [texto]="estado === 'Aprobada' ? '¿Aprobar la orden ' + numeroDe(o().codigo) + '? Pasa a bodega (el inventario, el asiento y la orden de pago se hacen al recibir) y ya no se anula.' : '¿Anular la orden ' + numeroDe(o().codigo) + '? No se puede deshacer.'"
                    [si]="(estado === 'Aprobada' ? 'Sí, aprobar la orden ' : 'Sí, anular la orden ') + numeroDe(o().codigo)" />
    }
    @if (api.error()) { <p class="admin-error" role="alert">{{ api.error() }}</p> }
  `,
})
export class OrdenItem {
  readonly o = input.required<Orden>();
  readonly cambio = output<Orden>();
  protected readonly documentoClaro = documentoClaro;
  protected readonly numeroDe = numeroDe;

  protected readonly api = new Llamada();
  protected readonly pregunta = signal<'Aprobada' | 'Anulada' | null>(null);
  protected readonly dinero = dinero;
  protected readonly costo = costo;
  protected readonly numero = numero;
  protected readonly cant = cant;
  protected readonly dia = dia;
  protected readonly claseEstado = claseEstado;
  protected readonly condiciones = condiciones;
  protected readonly cancelando = signal(false);
  protected readonly motivoCancelar = new FormControl('', { nonNullable: true });
  private readonly avisos = inject(AvisosService);
  private readonly injector = inject(Injector);
  private readonly aprobar = viewChild<ElementRef<HTMLElement>>('aprobar');
  private readonly anular = viewChild<ElementRef<HTMLElement>>('anular');
  private readonly cancelar = viewChild<ElementRef<HTMLElement>>('cancelar');
  private readonly motivo = viewChild<ElementRef<HTMLElement>>('motivo');

  constructor() {
    // Al abrir la pregunta, el foco va al motivo.
    effect(() => { if (this.cancelando()) enfocarLuego(this.injector, () => this.motivo()); });
  }

  protected dejarCancelar(): void {
    this.cancelando.set(false);
    this.api.error.set('');
    enfocarLuego(this.injector, () => this.cancelar());
  }

  protected async cancelarPendiente(): Promise<void> {
    const motivo = limpiarLinea(this.motivoCancelar.value);
    if (!motivo) { this.api.error.set('Escribe por qué ya no llega.'); return; }
    const hecho = await this.api.hacer<Orden>(`/admin/recepciones/${this.o().pendiente}/cancelar`, 'POST', { motivo });
    if (!hecho) return;
    this.cancelando.set(false);
    this.cambio.emit(hecho.datos);
    this.avisos.avisar(`Lo que faltaba de la orden ${numeroDe(this.o().codigo)} quedó cancelado.`);
  }

  protected armar(estado: 'Aprobada' | 'Anulada'): void {
    if (this.api.trabajando()) return;
    this.pregunta.set(estado);
    this.avisos.avisar(`¿${estado === 'Aprobada' ? 'Aprobar' : 'Anular'} la orden ${numeroDe(this.o().codigo)}? Pulsa «Sí» para confirmar o Escape para dejarla.`);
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
    this.avisos.avisar(`La orden ${numeroDe(this.o().codigo)} quedó ${estado.toLowerCase()}.`);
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
        <p class="admin-nota">Para hacer una orden hace falta un proveedor activo: créalo arriba.</p>
      } @else if (nueva()) {
        <app-nueva-orden [proveedores]="sirven()" [materiales]="materiales()" [cantones]="cantones()"
                         (cerrar)="cerrar()" (creada)="creada($event)" (proveedorCreado)="proveedorCreado.emit($event)" />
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
  readonly materiales = input.required<MaterialCompra[]>();
  readonly cantones = input.required<{ codigo: string; nombre: string }[]>();
  readonly proveedorCreado = output<ProveedorAdmin>();
  /** Una orden con un material nuevo cambia lo que vende el proveedor: la lista de arriba se refresca. */
  readonly proveedorCambio = output<ProveedorAdmin>();

  protected readonly carga = cargar<Orden[]>('/admin/ordenes', 'ordenes');
  protected readonly nueva = signal(false);
  // Se le pide a un proveedor activo (lo que aún no vende se agrega con su precio).
  protected readonly sirven = computed(() => this.proveedores().filter((p) => p.activo));
  protected readonly ordenes = computed(() => this.carga.datos() ?? []);
  private readonly boton = viewChild<ElementRef<HTMLElement>>('boton');
  private readonly injector = inject(Injector);
  private readonly http = inject(HttpClient);

  protected cerrar(): void {
    this.nueva.set(false);
    enfocarLuego(this.injector, () => this.boton());
  }

  protected async creada(o: Orden): Promise<void> {
    this.carga.ponerDatos([o, ...this.ordenes()]);
    this.cerrar();
    // Si se le agregó algo que no vendía, su ficha cambió: se trae otra vez.
    const p = this.proveedores().find((x) => x.codigo === o.proveedorCodigo);
    if (p && o.lineas.some((l) => !p.materiales.some((m) => m.codigo === l.codigo))) {
      try {
        const d = await pedirApi<{ proveedores: ProveedorAdmin[] }>(this.http, '/admin/proveedores');
        const nuevo = d.proveedores.find((x) => x.codigo === p.codigo);
        if (nuevo) this.proveedorCambio.emit(nuevo);
      } catch { /* se verá al volver a la pestaña */ }
    }
  }

  protected cambiada(n: Orden): void {
    this.carga.ponerDatos(this.ordenes().map((x) => (x.codigo === n.codigo ? n : x)));
  }
}
