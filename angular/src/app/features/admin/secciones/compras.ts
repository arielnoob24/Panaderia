import { ChangeDetectionStrategy, Component, ElementRef, Injector, computed, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { dinero } from '../../../core/catalogo/producto';
import { AvisosService } from '../../../core/avisos.service';
import { Llamada, aNumero, cargar, enfocarLuego, limpios } from '../comun/admin';
import { Seccion } from '../comun/seccion';
import { Ordenes, ProveedorAdmin } from './ordenes';

// ---- Panel, Compras: los proveedores y lo que vende cada uno -------------------------------
// Como frontend/src/admin/Compras.jsx. Primer paso del flujo de compras: antes
// de una orden hay que tener a quién comprarle y qué le compramos (la base
// solo deja pedir lo que el proveedor vende, con su precio de referencia sin
// IVA). Cédula, RUC, correo y teléfonos los revisa la base y su mensaje sale
// tal cual junto al formulario; aquí solo se evita ir al servidor con lo que
// se ve mal. Las órdenes de compra están en ordenes.ts.

interface MaterialCompra { codigo: string; nombre: string; unidad: string; }
interface DatosCompras {
  proveedores: ProveedorAdmin[];
  materiales: MaterialCompra[];
  cantones: { codigo: string; nombre: string }[];
}

const precioBueno = (t: string) => /^\d{1,4}([.,]\d{1,4})?$/.test(t.trim()) && aNumero(t) > 0 && aNumero(t) < 10000;
const diasBuenos = (t: string) => /^\d{1,3}$/.test(t.trim()) && Number(t) <= 365;
const texto = (v = '') => new FormControl(v, { nonNullable: true });

@Component({
  selector: 'app-nuevo-proveedor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  template: `
    <form class="admin-formulario" [formGroup]="form" (ngSubmit)="crear()" (input)="api.error.set('')" (change)="api.error.set('')"
          novalidate aria-labelledby="admin-nuevo-prov">
      <h3 id="admin-nuevo-prov" class="admin-subtitulo">Nuevo proveedor</h3>
      <div class="admin-campos">
        <label class="admin-campo"><span>Factura con</span>
          <select formControlName="tipo"><option value="05">Cédula</option><option value="04">RUC</option></select>
        </label>
        <label class="admin-campo"><span>{{ form.controls.tipo.value === '04' ? 'RUC' : 'Cédula' }}</span>
          <input type="text" inputmode="numeric" autocomplete="off" formControlName="identificacion"
                 [attr.aria-describedby]="api.error() ? 'admin-error-prov' : null" />
        </label>
        <label class="admin-campo admin-ancho"><span>Nombre o razón social</span>
          <input type="text" autocomplete="off" formControlName="razonSocial" />
        </label>
        <label class="admin-campo"><span>Correo</span><input type="email" autocomplete="off" formControlName="correo" /></label>
        <label class="admin-campo"><span>Celular (opcional)</span><input type="text" inputmode="tel" autocomplete="off" formControlName="celular" /></label>
        <label class="admin-campo"><span>Teléfono fijo (opcional)</span><input type="text" inputmode="tel" autocomplete="off" formControlName="telefono" /></label>
        <label class="admin-campo admin-ancho"><span>Dirección</span><input type="text" autocomplete="off" formControlName="direccion" /></label>
        <label class="admin-campo"><span>Cantón</span>
          <select formControlName="canton">
            @for (c of cantones(); track c.codigo) { <option [value]="c.codigo">{{ c.nombre }}</option> }
          </select>
        </label>
      </div>
      @if (api.error()) { <p id="admin-error-prov" class="admin-error" role="alert">{{ api.error() }}</p> }
      <div class="admin-acciones">
        <button class="cuenta-pedido-otra admin-guardar" type="submit" [attr.aria-disabled]="api.trabajando() || null">{{ api.trabajando() ? 'Creando…' : 'Crear proveedor' }}</button>
        <button class="admin-ver-mov" type="button" (click)="cerrar.emit()">Cancelar</button>
      </div>
    </form>
  `,
})
export class NuevoProveedor {
  readonly cantones = input.required<{ codigo: string; nombre: string }[]>();
  readonly creado = output<ProveedorAdmin>();
  readonly cerrar = output();

  protected readonly api = new Llamada();
  protected readonly form = new FormGroup({
    tipo: texto('05'), identificacion: texto(), razonSocial: texto(), correo: texto(),
    celular: texto(), telefono: texto(), direccion: texto(), canton: texto('1501'),
  });
  private readonly avisos = inject(AvisosService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected async crear(): Promise<void> {
    const hecho = await this.api.hacer<ProveedorAdmin>('/admin/proveedores', 'POST', limpios(this.form.getRawValue()));
    if (!hecho) {
      if (this.api.error()) this.host.nativeElement.querySelector('input')?.focus();
      return;
    }
    this.creado.emit(hecho.datos);
    this.avisos.avisar(`Creaste el proveedor ${hecho.datos.razonSocial}.`);
  }
}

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
  imports: [Vende],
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
      <br />Vende {{ p().materiales.length }} {{ p().materiales.length === 1 ? 'material' : 'materiales' }}
    </p>
    <div class="admin-acciones">
      <button class="admin-ver-mov" type="button" [attr.aria-expanded]="abierto()"
              [attr.aria-label]="(abierto() ? 'Ocultar' : 'Ver') + ' lo que vende ' + p().razonSocial"
              (click)="abierto.set(!abierto())">{{ abierto() ? 'Ocultar lo que vende' : 'Lo que vende' }}</button>
      <button class="admin-ver-mov" type="button" [attr.aria-disabled]="api.trabajando() || null"
              [attr.aria-label]="(p().activo ? 'Desactivar' : 'Activar') + ' a ' + p().razonSocial"
              (click)="cambiarActivo()">{{ p().activo ? 'Desactivar' : 'Activar' }}</button>
    </div>
    @if (api.error()) { <p class="admin-error" role="alert">{{ api.error() }}</p> }
    @if (abierto()) { <app-vende [p]="p()" [materiales]="materiales()" (cambio)="cambio.emit($event)" /> }
  `,
})
export class ProveedorItem {
  readonly p = input.required<ProveedorAdmin>();
  readonly materiales = input.required<MaterialCompra[]>();
  readonly cambio = output<ProveedorAdmin>();

  protected readonly api = new Llamada();
  protected readonly abierto = signal(false);
  private readonly avisos = inject(AvisosService);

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
  imports: [Seccion, NuevoProveedor, ProveedorItem, Ordenes],
  template: `
    <app-seccion id="admin-compras" titulo="Compras" que="los proveedores" [carga]="carga">
      @if (carga.datos(); as d) {
        <h3 class="admin-subtitulo">Proveedores</h3>
        <p class="admin-nota">A un proveedor solo se le puede pedir lo que tiene en «Lo que vende», con su precio de referencia.</p>
        @if (nuevo()) {
          <app-nuevo-proveedor [cantones]="d.cantones" (creado)="agregado($event)" (cerrar)="cerrar()" />
        } @else {
          <button #boton class="cuenta-pedido-otra admin-guardar" type="button" (click)="nuevo.set(true)">Nuevo proveedor</button>
        }
        @if (d.proveedores.length) {
          <ul class="admin-materiales">
            @for (p of d.proveedores; track p.codigo) { <li app-proveedor [p]="p" [materiales]="d.materiales" (cambio)="reemplazar($event)"></li> }
          </ul>
        } @else {
          <p class="admin-vacio">Todavía no hay proveedores. Crea el primero para poder hacer una orden de compra.</p>
        }
        <app-ordenes [proveedores]="d.proveedores" />
      }
    </app-seccion>
  `,
})
export class ComprasAdmin {
  protected readonly carga = cargar<DatosCompras>('/admin/proveedores');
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
    const d = this.carga.datos()!;
    const proveedores = [...d.proveedores, p].sort((a, b) => a.razonSocial.localeCompare(b.razonSocial, 'es'));
    this.carga.ponerDatos({ ...d, proveedores });
    this.cerrar();
  }
}
