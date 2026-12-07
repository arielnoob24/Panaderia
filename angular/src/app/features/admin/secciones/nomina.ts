import { ChangeDetectionStrategy, Component, ElementRef, Injector, OnInit, inject, input, output, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { dinero } from '../../../core/catalogo/producto';
import { AvisosService } from '../../../core/avisos.service';
import { Llamada, aNumero, cargar, enfocarLuego } from '../comun/admin';
import { Seccion } from '../comun/seccion';
import { Confirma } from '../comun/confirma';

// ---- Panel, Nómina: los roles de pago --------------------------------------------------------
// Como frontend/src/admin/Nomina.jsx. Solo el Administrador. Se abre el rol de
// un empleado en un mes (la base le pone el sueldo y el aporte al IESS), se le
// agregan horas extra, fondo de reserva, préstamo o impuesto a la renta, y se
// aprueba (crea el asiento y fija la fecha de pago) o se anula. Aprobar y
// anular no se deshacen y piden confirmar.

interface Rol {
  codigo: string; nombre: string; mes: number; anio: number; estado: string; fechaPago?: string;
  ingresos: number; descuentos: number; neto: number;
  lineas: { numero: string; nombre: string; tipo: 'ING' | 'DES'; cantidad: number; valor: number; fija: boolean }[];
}
interface DatosNomina {
  nominas: Rol[];
  empleados: { codigo: string; nombre: string }[];
  conceptos: { numero: string; nombre: string }[];
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const texto = (v = '') => new FormControl(v, { nonNullable: true });

@Component({
  selector: 'app-abrir-rol',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  template: `
    <form class="admin-formulario" [formGroup]="form" (ngSubmit)="crear()" (input)="api.error.set('')" (change)="api.error.set('')"
          novalidate aria-labelledby="admin-abrir-rol">
      <h3 id="admin-abrir-rol" class="admin-subtitulo">Abrir un rol</h3>
      <div class="admin-campos">
        <label class="admin-campo"><span>Empleado</span>
          <select formControlName="empleado">@for (e of empleados(); track e.codigo) { <option [value]="e.codigo">{{ e.nombre }}</option> }</select>
        </label>
        <label class="admin-campo"><span>Mes</span>
          <select formControlName="mes">@for (m of meses; track m) { <option [value]="'' + ($index + 1)">{{ m }}</option> }</select>
        </label>
        <label class="admin-campo"><span>Año</span><input type="text" inputmode="numeric" autocomplete="off" formControlName="anio" /></label>
      </div>
      <div class="admin-acciones">
        <button class="cuenta-pedido-otra admin-guardar" type="submit" [attr.aria-disabled]="api.trabajando() || null">Abrir rol</button>
        <button class="admin-no" type="button" (click)="cerrar.emit()">Cancelar</button>
      </div>
      @if (api.error()) { <p class="admin-error" role="alert">{{ api.error() }}</p> }
    </form>
  `,
})
export class AbrirRol implements OnInit {
  readonly empleados = input.required<{ codigo: string; nombre: string }[]>();
  readonly creado = output<Rol>();
  readonly cerrar = output();

  protected readonly api = new Llamada();
  protected readonly meses = MESES;
  protected readonly form = new FormGroup({
    empleado: texto(),
    mes: texto(String(new Date().getMonth() + 1)),
    anio: texto(String(new Date().getFullYear())),
  });
  private readonly avisos = inject(AvisosService);

  ngOnInit(): void {
    this.form.controls.empleado.setValue(this.empleados()[0]?.codigo ?? '');
  }

  protected async crear(): Promise<void> {
    const v = this.form.getRawValue();
    const hecho = await this.api.hacer<Rol>('/admin/nomina', 'POST', { empleado: v.empleado, mes: Number(v.mes), anio: Number(v.anio.trim()) });
    if (!hecho) return;
    const r = hecho.datos;
    this.creado.emit(r);
    this.avisos.avisar(`Abriste el rol de ${r.nombre} de ${MESES[r.mes - 1]} de ${r.anio}.`);
  }
}

@Component({
  selector: 'li[app-rol]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, Confirma],
  host: { class: 'admin-material' },
  template: `
    <div class="admin-material-cabeza">
      <h4 class="admin-proveedor-nombre">{{ r().nombre }} · {{ periodo() }}</h4>
      <span [class]="r().estado === 'Anulado' ? 'admin-agotado' : 'admin-estado' + (abierto() ? ' is-abierto' : '')">{{ r().estado }}</span>
    </div>
    <ul class="admin-lista admin-orden-lineas" [attr.aria-label]="'Líneas del rol de ' + r().nombre + ' de ' + periodo()">
      @for (l of r().lineas; track l.numero) {
        <li>
          <span>{{ l.nombre }}<small>{{ l.tipo === 'ING' ? 'ingreso' : 'descuento' }}{{ +l.cantidad !== 1 ? ' · ' + cuantos(l.nombre, +l.cantidad) : '' }}</small></span>
          <span>{{ l.tipo === 'DES' ? '−' : '' }}{{ dinero(+l.valor) }}</span>
          @if (abierto() && !l.fija) {
            <button class="admin-ver-mov" type="button" [attr.aria-disabled]="api.trabajando() || null"
                    [attr.aria-label]="'Quitar ' + l.nombre + ' del rol de ' + r().nombre" (click)="quitar(l)">Quitar</button>
          }
        </li>
      }
    </ul>
    <p class="admin-material-datos">
      Ingresos {{ dinero(+r().ingresos) }} · Descuentos {{ dinero(+r().descuentos) }} · <strong>Neto {{ dinero(+r().neto) }}</strong>
      @if (r().fechaPago) { <br />Pagado el {{ r().fechaPago }} }
    </p>

    @if (abierto()) {
      <form class="admin-campos admin-vende-form" [formGroup]="linea" (ngSubmit)="agregar()" (input)="api.error.set('')" (change)="api.error.set('')"
            novalidate [attr.aria-label]="'Agregar una línea al rol de ' + r().nombre + ' de ' + periodo()">
        <label class="admin-campo"><span>Concepto</span>
          <select formControlName="concepto">@for (c of conceptos(); track c.numero) { <option [value]="c.numero">{{ c.nombre }}</option> }</select>
        </label>
        <label class="admin-campo"><span>Cantidad (días u horas)</span><input type="text" inputmode="decimal" formControlName="cantidad" /></label>
        <label class="admin-campo"><span>Valor ($)</span><input type="text" inputmode="decimal" formControlName="valor" /></label>
        <button class="cuenta-pedido-otra admin-guardar" type="submit" [attr.aria-disabled]="api.trabajando() || null">Agregar línea</button>
      </form>
      <div class="admin-acciones">
        <button #aprobar class="cuenta-pedido-otra admin-guardar" type="button" [attr.aria-disabled]="api.trabajando() || null"
                [attr.aria-label]="'Aprobar el rol de ' + r().nombre + ' de ' + periodo()" (click)="armar('Aprobado')">Aprobar</button>
        <button #anular class="admin-cancelar" type="button" [attr.aria-disabled]="api.trabajando() || null"
                [attr.aria-label]="'Anular el rol de ' + r().nombre + ' de ' + periodo()" (click)="armar('Anulado')">Anular</button>
      </div>
    }

    @if (pregunta(); as estado) {
      <app-confirma [etiqueta]="'Confirmar sobre el rol de ' + r().nombre" [peligro]="estado === 'Anulado'" [trabajando]="api.trabajando()"
                    [texto]="estado === 'Aprobado' ? '¿Aprobar el rol de ' + r().nombre + ' de ' + periodo() + '? Se crea su asiento y ya no se puede cambiar.' : '¿Anular el rol de ' + r().nombre + ' de ' + periodo() + '? No se puede deshacer.'"
                    [si]="estado === 'Aprobado' ? 'Sí, aprobar' : 'Sí, anular'" (confirmar)="confirmar(estado)" (dejar)="dejar($event)" />
    }
    @if (api.error()) { <p class="admin-error" role="alert">{{ api.error() }}</p> }
  `,
})
export class RolItem implements OnInit {
  readonly r = input.required<Rol>();
  readonly conceptos = input.required<{ numero: string; nombre: string }[]>();
  readonly cambio = output<Rol>();

  protected readonly api = new Llamada();
  protected readonly pregunta = signal<'Aprobado' | 'Anulado' | null>(null);
  protected readonly linea = new FormGroup({ concepto: texto(), cantidad: texto('1'), valor: texto() });
  protected readonly dinero = dinero;
  // 'Sueldo' · 30 días, 'Horas extra' · 8 horas: la cantidad con lo que cuenta.
  protected readonly cuantos = (nombre: string, n: number): string =>
    /hora/i.test(nombre) ? n + ' horas' : /sueldo|salario/i.test(nombre) ? n + ' días' : '× ' + n;
  private readonly avisos = inject(AvisosService);
  private readonly injector = inject(Injector);
  private readonly aprobar = viewChild<ElementRef<HTMLElement>>('aprobar');
  private readonly anular = viewChild<ElementRef<HTMLElement>>('anular');

  protected abierto(): boolean { return this.r().estado === 'Abierto'; }
  protected periodo(): string { return `${MESES[this.r().mes - 1]} de ${this.r().anio}`; }

  ngOnInit(): void {
    this.linea.controls.concepto.setValue(this.conceptos()[0]?.numero ?? '');
  }

  private async llamar(ruta: string, metodo: 'POST' | 'PUT', cuerpo: unknown, aviso: string): Promise<boolean> {
    this.pregunta.set(null);
    const hecho = await this.api.hacer<Rol>(ruta, metodo, cuerpo);
    if (!hecho) return false;
    this.cambio.emit(hecho.datos);
    this.avisos.avisar(aviso);
    return true;
  }

  protected async agregar(): Promise<void> {
    const v = this.linea.getRawValue();
    const cantidad = aNumero(v.cantidad);
    const valor = aNumero(v.valor);
    if (!(cantidad > 0) || !(valor > 0)) { this.api.error.set('Escribe una cantidad y un valor mayores que 0.'); return; }
    const bien = await this.llamar(`/admin/nomina/${this.r().codigo}/lineas`, 'PUT', { concepto: v.concepto, cantidad, valor },
      `Guardaste la línea en el rol de ${this.r().nombre}.`);
    if (bien) this.linea.controls.valor.setValue('');
  }

  protected quitar(l: { numero: string; nombre: string }): void {
    void this.llamar(`/admin/nomina/${this.r().codigo}/lineas/quitar`, 'POST', { concepto: l.numero }, `Quitaste «${l.nombre}» del rol de ${this.r().nombre}.`);
  }

  protected armar(estado: 'Aprobado' | 'Anulado'): void {
    if (this.api.trabajando()) return;
    this.pregunta.set(estado);
    this.avisos.avisar(`¿${estado === 'Aprobado' ? 'Aprobar' : 'Anular'} el rol de ${this.r().nombre} de ${this.periodo()}? Pulsa «Sí» para confirmar o Escape para dejarlo.`);
  }

  protected dejar(volver: boolean): void {
    const estado = this.pregunta();
    this.pregunta.set(null);
    if (volver) enfocarLuego(this.injector, () => (estado === 'Anulado' ? this.anular() : this.aprobar()));
  }

  protected confirmar(estado: 'Aprobado' | 'Anulado'): void {
    const n = this.r().nombre;
    void this.llamar(`/admin/nomina/${this.r().codigo}`, 'PUT', { estado }, estado === 'Aprobado' ? `Aprobaste el rol de ${n}.` : `Anulaste el rol de ${n}.`);
  }
}

@Component({
  selector: 'app-admin-nomina',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Seccion, AbrirRol, RolItem],
  template: `
    <app-seccion id="admin-nomina" titulo="Nómina" que="la nómina" [carga]="carga">
      @if (carga.datos(); as d) {
        @if (abrir()) {
          <app-abrir-rol [empleados]="d.empleados" (cerrar)="cerrar()" (creado)="creado($event)" />
        } @else {
          <button #boton class="cuenta-pedido-otra admin-guardar" type="button" (click)="abrir.set(true)">Abrir un rol</button>
        }
        <h3 class="admin-subtitulo">Roles de pago</h3>
        @if (d.nominas.length) {
          <ul class="admin-materiales">
            @for (r of d.nominas; track r.codigo) { <li app-rol [r]="r" [conceptos]="d.conceptos" (cambio)="reemplazar($event)"></li> }
          </ul>
        } @else {
          <p class="admin-vacio">Todavía no hay roles de pago.</p>
        }
      }
    </app-seccion>
  `,
})
export class NominaAdmin {
  protected readonly carga = cargar<DatosNomina>('/admin/nomina');
  protected readonly abrir = signal(false);
  private readonly boton = viewChild<ElementRef<HTMLElement>>('boton');
  private readonly injector = inject(Injector);

  protected cerrar(): void {
    this.abrir.set(false);
    enfocarLuego(this.injector, () => this.boton());
  }

  protected creado(r: Rol): void {
    const d = this.carga.datos()!;
    this.carga.ponerDatos({ ...d, nominas: [r, ...d.nominas] });
    this.cerrar();
  }

  protected reemplazar(r: Rol): void {
    const d = this.carga.datos()!;
    this.carga.ponerDatos({ ...d, nominas: d.nominas.map((x) => (x.codigo === r.codigo ? r : x)) });
  }
}
