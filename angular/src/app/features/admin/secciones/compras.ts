import { ChangeDetectionStrategy, Component, ElementRef, Injector, computed, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PanelService } from '../../../core/admin/panel.service';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { dinero } from '../../../core/catalogo/producto';
import { AvisosService } from '../../../core/avisos.service';
import { Llamada, aNumero, cargar, enfocarLuego, limpios } from '../comun/admin';
import { condiciones, diasCreditoBuenos } from '../comun/inventario';
import { Seccion } from '../comun/seccion';
import { NuevoProveedor } from './nuevo-proveedor';
import { Ordenes, ProveedorAdmin } from './ordenes';

// ---- Panel, Compras: los proveedores y lo que vende cada uno -------------------------------
// Como frontend/src/admin/Compras.jsx. Primer paso del flujo de compras: antes
// de una orden hay que tener a quién comprarle y qué le compramos (la base
// solo deja pedir lo que el proveedor vende, con su precio de referencia sin
// IVA). Cédula, RUC, correo y teléfonos los revisa la base y su mensaje sale
// tal cual junto al formulario; aquí solo se evita ir al servidor con lo que
// se ve mal. Cada proveedor tiene sus condiciones de pago (contado o días
// de crédito): dicen cuándo vence la orden de pago de lo que se le recibe.
// Las órdenes de compra están en ordenes.ts; el formulario de un proveedor
// nuevo, en nuevo-proveedor.ts.

export interface MaterialCompra { codigo: string; nombre: string; unidad: string; }
interface DatosCompras {
  proveedores: ProveedorAdmin[];
  materiales: MaterialCompra[];
  cantones: { codigo: string; nombre: string }[];
}

const precioBueno = (t: string) => /^\d{1,4}([.,]\d{1,4})?$/.test(t.trim()) && aNumero(t) > 0 && aNumero(t) < 10000;
const diasBuenos = (t: string) => /^\d{1,3}$/.test(t.trim()) && Number(t) <= 365;
const texto = (v = '') => new FormControl(v, { nonNullable: true });

// Lo que vende un proveedor, con el formulario para agregar un material.
@Component({
  selector: 'app-vende',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  host: { class: 'admin-vende' },
  template: `
    <h4 class="admin-subtitulo">Qué vende</h4>
    @if (p().materiales.length) {
      <ul class="admin-lista">
        @for (m of p().materiales; track m.codigo) {
          <li>
            <span>{{ m.nombre }}<small>{{ dinero(+m.precio) }} por {{ m.unidad }} sin IVA · entrega en {{ m.dias }} {{ m.dias === 1 ? 'día' : 'días' }}</small></span>
            <button class="admin-ver-mov" type="button" [attr.aria-label]="'Quitar ' + m.nombre + ' de lo que vende ' + p().razonSocial"
                    [attr.aria-disabled]="api.trabajando() || null" (click)="quitar(m)">Quitar</button>
          </li>
        }
      </ul>
    } @else {
      <p class="admin-vacio">Todavía no se le ha puesto nada. Sin esto no se le puede hacer una orden de compra.</p>
    }
    @if (libres().length) {
      <form class="admin-campos admin-vende-form" [formGroup]="form" (ngSubmit)="agregar()" (input)="api.error.set('')" (change)="api.error.set('')"
            novalidate [attr.aria-label]="'Agregar lo que vende ' + p().razonSocial">
        <label class="admin-campo"><span>Material</span>
          <select formControlName="material">
            @for (m of libres(); track m.codigo) { <option [value]="m.codigo">{{ m.nombre }} ({{ m.unidad }})</option> }
          </select>
        </label>
        <label class="admin-campo"><span>Precio sin IVA</span>
          <input type="text" inputmode="decimal" formControlName="precio" [attr.aria-describedby]="api.error() ? idError() : null"
                 [attr.aria-invalid]="(api.error() && !precioBueno(form.controls.precio.value)) || null" />
        </label>
        <label class="admin-campo"><span>Días de entrega</span><input type="text" inputmode="numeric" formControlName="dias" /></label>
        <button class="cuenta-pedido-otra admin-guardar" type="submit" [attr.aria-disabled]="api.trabajando() || null">Agregar</button>
      </form>
    }
    @if (api.error()) { <p [id]="idError()" class="admin-error" role="alert">{{ api.error() }}</p> }
  `,
})
export class Vende {
  readonly p = input.required<ProveedorAdmin>();
  readonly materiales = input.required<MaterialCompra[]>();
  readonly cambio = output<ProveedorAdmin>();

  protected readonly api = new Llamada();
  protected readonly form = new FormGroup({ material: texto(), precio: texto(), dias: texto('1') });
  protected readonly libres = computed(() => this.materiales().filter((m) => !this.p().materiales.some((x) => x.codigo === m.codigo)));
  protected readonly idError = computed(() => `admin-error-vende-${this.p().codigo}`);
  protected readonly dinero = dinero;
  protected readonly precioBueno = precioBueno;
  private readonly avisos = inject(AvisosService);

  constructor() {
    // El material elegido es siempre uno de los que todavía no vende.
    effect(() => {
      const libres = this.libres();
      const c = this.form.controls.material;
      if (!libres.some((m) => m.codigo === c.value)) c.setValue(libres[0]?.codigo ?? '');
    });
  }

  private async llamar(ruta: string, metodo: 'POST' | 'PUT', cuerpo: unknown, aviso: string): Promise<boolean> {
    const hecho = await this.api.hacer<ProveedorAdmin>(ruta, metodo, cuerpo);
    if (!hecho) return false;
    this.cambio.emit(hecho.datos);
    this.avisos.avisar(aviso);
    return true;
  }

  protected quitar(m: { codigo: string; nombre: string }): void {
    const p = this.p();
    void this.llamar(`/admin/proveedores/${p.codigo}/materiales/${m.codigo}/quitar`, 'POST', undefined, `${p.razonSocial} ya no vende ${m.nombre}.`);
  }

  protected async agregar(): Promise<void> {
    const { material, precio, dias } = this.form.getRawValue();
    if (this.api.trabajando() || !material) return;
    if (!precioBueno(precio)) { this.api.error.set('El precio va mayor que 0 y menor que 10000, sin IVA.'); return; }
    if (!diasBuenos(dias)) { this.api.error.set('Los días de entrega van de 0 a 365.'); return; }
    const p = this.p();
    const nombre = this.materiales().find((m) => m.codigo === material)?.nombre;
    const bien = await this.llamar(`/admin/proveedores/${p.codigo}/materiales/${material}`, 'PUT',
      { precio: aNumero(precio), dias: Number(dias) }, `${p.razonSocial} vende ${nombre}.`);
    if (bien) this.form.patchValue({ precio: '' });
  }
}

@Component({
  selector: 'li[app-proveedor]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Vende, ReactiveFormsModule],
  host: { class: 'admin-material' },
  template: `
    <div class="admin-material-cabeza">
      <h3 class="admin-proveedor-nombre">{{ p().razonSocial }}</h3>
      @if (!p().activo) { <span class="admin-agotado">Desactivado</span> }
    </div>
    <p class="admin-material-datos">
      {{ p().tipo }} {{ p().identificacion }} · {{ p().canton }}
      <br />{{ p().correo }}{{ p().celular ? ' · ' + p().celular : '' }}{{ p().telefono ? ' · ' + p().telefono : '' }}
      <br />{{ p().direccion }}
      <br />Vende {{ p().materiales.length }} {{ p().materiales.length === 1 ? 'material' : 'materiales' }} · paga: {{ condiciones(p().diasCredito) }}
    </p>
    <div class="admin-acciones">
      <button class="admin-ver-mov" type="button" [attr.aria-expanded]="abierto()"
              [attr.aria-label]="(abierto() ? 'Ocultar' : 'Ver') + ' lo que vende ' + p().razonSocial"
              (click)="abierto.set(!abierto())">{{ abierto() ? 'Ocultar lo que vende' : 'Lo que vende' }}</button>
      <button class="admin-ver-mov" type="button" [attr.aria-disabled]="api.trabajando() || null"
              [attr.aria-label]="(p().activo ? 'Desactivar' : 'Activar') + ' a ' + p().razonSocial"
              (click)="cambiarActivo()">{{ p().activo ? 'Desactivar' : 'Activar' }}</button>
      <button class="admin-ver-mov" type="button" [attr.aria-expanded]="pago()"
              [attr.aria-label]="'Condiciones de pago de ' + p().razonSocial" (click)="abrirPago()">Condiciones de pago</button>
      <button class="admin-ver-mov" type="button" [attr.aria-expanded]="editando()"
              [attr.aria-label]="'Cambiar los datos y el cantón de ' + p().razonSocial" (click)="abrirDatos()">Datos y cantón</button>
    </div>
    @if (editando()) {
      <form class="admin-campos admin-vende-form" [formGroup]="datos" (ngSubmit)="guardarDatos()" (input)="api.error.set('')" novalidate
            [attr.aria-label]="'Datos y cantón de ' + p().razonSocial">
        <label class="admin-campo admin-ancho"><span>Razón social</span><input type="text" autocomplete="off" maxlength="100" formControlName="razonSocial" /></label>
        <label class="admin-campo"><span>Correo</span><input type="email" autocomplete="off" maxlength="80" formControlName="correo" /></label>
        <label class="admin-campo"><span>Celular (opcional)</span><input type="tel" inputmode="numeric" autocomplete="off" maxlength="10" formControlName="celular" /></label>
        <label class="admin-campo"><span>Teléfono fijo (opcional)</span><input type="tel" inputmode="numeric" autocomplete="off" maxlength="9" formControlName="telefono" /></label>
        <label class="admin-campo admin-ancho"><span>Dirección</span><input type="text" autocomplete="off" maxlength="150" formControlName="direccion" /></label>
        <label class="admin-campo"><span>Cantón</span>
          <select formControlName="canton">@for (c of cantones(); track c.codigo) { <option [value]="c.codigo">{{ c.nombre }}</option> }</select>
        </label>
        <button class="cuenta-pedido-otra admin-guardar" type="submit" [attr.aria-disabled]="api.trabajando() || null">Guardar</button>
      </form>
    }
    @if (pago()) {
      <form class="admin-campos admin-vende-form" (ngSubmit)="guardarPago()" (input)="api.error.set('')" novalidate
            [attr.aria-label]="'Condiciones de pago de ' + p().razonSocial">
        <label class="admin-campo"><span>Días de crédito (0 = contado)</span>
          <input type="text" inputmode="numeric" autocomplete="off" [formControl]="dias"
                 [attr.aria-invalid]="(api.error() && !diasCreditoBuenos(dias.value)) || null" />
        </label>
        <button class="cuenta-pedido-otra admin-guardar" type="submit" [attr.aria-disabled]="api.trabajando() || null">Guardar</button>
      </form>
    }
    @if (api.error()) { <p class="admin-error" role="alert">{{ api.error() }}</p> }
    @if (abierto()) { <app-vende [p]="p()" [materiales]="materiales()" (cambio)="cambio.emit($event)" /> }
  `,
})
export class ProveedorItem {
  readonly p = input.required<ProveedorAdmin>();
  readonly materiales = input.required<MaterialCompra[]>();
  readonly cantones = input<{ codigo: string; nombre: string }[]>([]);
  readonly cambio = output<ProveedorAdmin>();

  protected readonly api = new Llamada();
  protected readonly abierto = signal(false);
  protected readonly pago = signal(false);
  protected readonly editando = signal(false);
  protected readonly datos = new FormGroup({
    razonSocial: texto(), correo: texto(), celular: texto(), telefono: texto(), direccion: texto(), canton: texto(),
  });
  protected readonly dias = texto();
  protected readonly condiciones = condiciones;
  protected readonly diasCreditoBuenos = diasCreditoBuenos;
  private readonly avisos = inject(AvisosService);

  protected abrirPago(): void {
    this.dias.setValue(String(this.p().diasCredito ?? 0));
    this.pago.set(!this.pago());
  }

  protected abrirDatos(): void {
    const p = this.p();
    this.datos.setValue({
      razonSocial: p.razonSocial, correo: p.correo, celular: p.celular ?? '', telefono: p.telefono ?? '',
      direccion: p.direccion, canton: p.cantonCodigo ?? '',
    });
    this.api.error.set('');
    this.editando.set(!this.editando());
  }

  // La base revisa cada dato (correo, celular de 10 cifras, fijo de 9, cantón).
  protected async guardarDatos(): Promise<void> {
    if (this.api.trabajando()) return;
    const v = limpios(this.datos.getRawValue());
    if (!v.razonSocial || !v.correo || !v.direccion) { this.api.error.set('Escribe la razón social, el correo y la dirección.'); return; }
    const p = this.p();
    const hecho = await this.api.hacer<ProveedorAdmin>(`/admin/proveedores/${p.codigo}`, 'PUT', {
      razonSocial: v.razonSocial, correo: v.correo, celular: v.celular, telefono: v.telefono, direccion: v.direccion,
      ...(v.canton ? { canton: v.canton } : {}),
    });
    if (!hecho) return;
    this.cambio.emit(hecho.datos);
    this.editando.set(false);
    this.avisos.avisar(`Guardaste los datos de ${hecho.datos.razonSocial} (${hecho.datos.canton}).`);
  }

  protected async guardarPago(): Promise<void> {
    if (this.api.trabajando()) return;
    if (!diasCreditoBuenos(this.dias.value)) { this.api.error.set('Los días de crédito van de 0 (contado) a 365.'); return; }
    const p = this.p();
    const hecho = await this.api.hacer<ProveedorAdmin>(`/admin/proveedores/${p.codigo}`, 'PUT', { diasCredito: Number(this.dias.value) });
    if (!hecho) return;
    this.cambio.emit(hecho.datos);
    this.pago.set(false);
    this.avisos.avisar(`${p.razonSocial} ahora se paga: ${condiciones(hecho.datos.diasCredito).toLowerCase()}.`);
  }

  protected async cambiarActivo(): Promise<void> {
    const p = this.p();
    const hecho = await this.api.hacer<ProveedorAdmin>(`/admin/proveedores/${p.codigo}`, 'PUT', { activo: !p.activo });
    if (!hecho) return;
    this.cambio.emit(hecho.datos);
    this.avisos.avisar(`${p.razonSocial} quedó ${p.activo ? 'desactivado' : 'activo'}.`);
  }
}

@Component({
  selector: 'app-admin-compras',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Seccion, NuevoProveedor, ProveedorItem, Ordenes, RouterLink],
  template: `
    <app-seccion id="admin-compras" titulo="Compras" que="los proveedores" [carga]="carga">
      @if (carga.datos(); as d) {
        <h3 class="admin-subtitulo">Proveedores</h3>
        <p class="admin-nota">A un proveedor solo se le puede pedir lo que tiene en «Lo que vende», con su precio de referencia.</p>
        <!-- La base pide la ficha de empleado al crear la orden: se dice antes. -->
        <p class="admin-nota">Para crear o recibir una orden, tu cuenta tiene que estar ligada a tu ficha de empleado.
          Si no lo está, @if (puedeEquipo()) { <a routerLink="/admin/equipo">lígala en Equipo</a> } @else { pide a quien administra que la ligue en Equipo }.</p>
        @if (nuevo()) {
          <app-nuevo-proveedor [cantones]="d.cantones" (creado)="agregado($event)" (cerrar)="cerrar()" />
        } @else {
          <button #boton class="cuenta-pedido-otra admin-guardar" type="button" (click)="nuevo.set(true)">Nuevo proveedor</button>
        }
        @if (d.proveedores.length) {
          <ul class="admin-materiales">
            @for (p of d.proveedores; track p.codigo) { <li app-proveedor [p]="p" [materiales]="d.materiales" [cantones]="d.cantones" (cambio)="reemplazar($event)"></li> }
          </ul>
        } @else {
          <p class="admin-vacio">Todavía no hay proveedores. Crea el primero para poder hacer una orden de compra.</p>
        }
        <app-ordenes [proveedores]="d.proveedores" [materiales]="d.materiales" [cantones]="d.cantones"
                     (proveedorCambio)="reemplazar($event)" (proveedorCreado)="sumar($event)" />
      }
    </app-seccion>
  `,
})
export class ComprasAdmin {
  protected readonly carga = cargar<DatosCompras>('/admin/proveedores');
  private readonly panel = inject(PanelService);
  protected readonly puedeEquipo = computed(() => this.panel.secciones().some((x) => x.id === 'equipo'));
  protected readonly nuevo = signal(false);
  private readonly boton = viewChild<ElementRef<HTMLElement>>('boton');
  private readonly injector = inject(Injector);

  // Al cerrar el formulario, el foco vuelve al botón que lo abrió.
  protected cerrar(): void {
    this.nuevo.set(false);
    enfocarLuego(this.injector, () => this.boton());
  }

  protected reemplazar(p: ProveedorAdmin): void {
    const d = this.carga.datos()!;
    this.carga.ponerDatos({ ...d, proveedores: d.proveedores.map((x) => (x.codigo === p.codigo ? p : x)) });
  }

  protected agregado(p: ProveedorAdmin): void {
    this.sumar(p);
    this.cerrar();
  }

  // Un proveedor nuevo, desde aquí o desde una orden de compra.
  protected sumar(p: ProveedorAdmin): void {
    const d = this.carga.datos()!;
    const proveedores = [...d.proveedores, p].sort((a, b) => a.razonSocial.localeCompare(b.razonSocial, 'es'));
    this.carga.ponerDatos({ ...d, proveedores });
  }
}
