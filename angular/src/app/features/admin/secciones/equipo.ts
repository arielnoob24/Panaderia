import { ChangeDetectionStrategy, Component, ElementRef, Injector, OnInit, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { dinero } from '../../../core/catalogo/producto';
import { AvisosService } from '../../../core/avisos.service';
import { AuthService } from '../../../core/auth/auth.service';
import { Llamada, cargar, enfocarLuego, limpios } from '../comun/admin';
import { Seccion } from '../comun/seccion';
import { Confirma } from '../comun/confirma';

// ---- Panel, Equipo: los empleados y quién entra al panel -----------------------------------
// Como frontend/src/admin/Equipo.jsx. Solo el Administrador: dar de alta a un
// empleado (la base revisa cédula, correo, celular y edad), cambiarle el
// cargo, el sueldo o el cantón donde vive, y darle o quitarle el acceso al panel ligando su cuenta
// del sitio con el rol Empleado o Administrador. Dar de baja le quita el
// acceso. Nadie se quita el acceso ni se cambia el rol a sí mismo: esos
// botones no salen en la ficha propia, y la API también lo niega; sí puede
// ligar su cuenta a su ficha con el rol que ya tiene. Quitar acceso y dar de baja piden confirmar.

interface Opcion { codigo: string; nombre: string; }
interface Empleado {
  codigo: string; nombre: string; activo: boolean; cargo: string; cargoCodigo: string; contrato: string; sueldo: number;
  cedula: string; correo: string; celular: string;
  canton?: string; cantonCodigo?: string;
  cuentas: { correo: string; rol: string; activa: boolean }[];
}
interface DatosEquipo { empleados: Empleado[]; cargos: Opcion[]; cantones: Opcion[]; }

const CONTRATOS = [['PER', 'Permanente'], ['TEM', 'Temporal'], ['TER', 'Tercerizado'], ['SPR', 'Servicios profesionales']];
const texto = (v = '') => new FormControl(v, { nonNullable: true });

@Component({
  selector: 'app-nuevo-empleado',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  template: `
    <form class="admin-formulario" [formGroup]="form" (ngSubmit)="crear()" (input)="api.error.set('')" (change)="api.error.set('')"
          novalidate aria-labelledby="admin-nuevo-emp">
      <h3 id="admin-nuevo-emp" class="admin-subtitulo">Nuevo empleado</h3>
      <div class="admin-campos">
        <label class="admin-campo"><span>Cédula</span><input type="text" autocomplete="off" inputmode="numeric" formControlName="cedula" /></label>
        <label class="admin-campo"><span>Primer nombre</span><input type="text" autocomplete="off" formControlName="primerNombre" /></label>
        <label class="admin-campo"><span>Segundo nombre (opcional)</span><input type="text" autocomplete="off" formControlName="segundoNombre" /></label>
        <label class="admin-campo"><span>Primer apellido</span><input type="text" autocomplete="off" formControlName="primerApellido" /></label>
        <label class="admin-campo"><span>Segundo apellido (opcional)</span><input type="text" autocomplete="off" formControlName="segundoApellido" /></label>
        <label class="admin-campo"><span>Fecha de nacimiento</span><input type="date" formControlName="nacimiento" /></label>
        <label class="admin-campo"><span>Sexo</span>
          <select formControlName="sexo"><option value="H">Hombre</option><option value="M">Mujer</option></select>
        </label>
        <label class="admin-campo"><span>Correo</span><input type="email" autocomplete="off" formControlName="correo" /></label>
        <label class="admin-campo"><span>Celular</span><input type="text" autocomplete="off" inputmode="tel" formControlName="celular" /></label>
        <label class="admin-campo admin-ancho"><span>Dirección</span><input type="text" autocomplete="off" formControlName="direccion" /></label>
        <label class="admin-campo"><span>Cantón</span>
          <select formControlName="canton">@for (c of cantones(); track c.codigo) { <option [value]="c.codigo">{{ c.nombre }}</option> }</select>
        </label>
        <label class="admin-campo"><span>Cargo</span>
          <select formControlName="cargo">@for (c of cargos(); track c.codigo) { <option [value]="c.codigo">{{ c.nombre }}</option> }</select>
        </label>
        <label class="admin-campo"><span>Contrato</span>
          <select formControlName="contrato">@for (c of contratos; track c[0]) { <option [value]="c[0]">{{ c[1] }}</option> }</select>
        </label>
        <label class="admin-campo"><span>Sueldo mensual ($)</span><input type="text" autocomplete="off" inputmode="decimal" formControlName="sueldo" /></label>
      </div>
      @if (api.error()) { <p class="admin-error" role="alert">{{ api.error() }}</p> }
      <div class="admin-acciones">
        <button class="cuenta-pedido-otra admin-guardar" type="submit" [attr.aria-disabled]="api.trabajando() || null">{{ api.trabajando() ? 'Guardando…' : 'Dar de alta' }}</button>
        <button class="admin-ver-mov" type="button" (click)="cerrar.emit()">Cancelar</button>
      </div>
    </form>
  `,
})
export class NuevoEmpleado implements OnInit {
  readonly cargos = input.required<Opcion[]>();
  readonly cantones = input.required<Opcion[]>();
  readonly creado = output<Empleado>();
  readonly cerrar = output();

  protected readonly api = new Llamada();
  protected readonly contratos = CONTRATOS;
  protected readonly form = new FormGroup({
    cedula: texto(), primerNombre: texto(), segundoNombre: texto(), primerApellido: texto(), segundoApellido: texto(),
    nacimiento: texto(), sexo: texto('H'), correo: texto(), celular: texto(), direccion: texto(), canton: texto('1501'),
    cargo: texto(), contrato: texto('PER'), sueldo: texto(),
  });
  private readonly avisos = inject(AvisosService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  ngOnInit(): void {
    this.form.controls.cargo.setValue(this.cargos()[0]?.codigo ?? '');
  }

  protected async crear(): Promise<void> {
    const v = limpios(this.form.getRawValue());
    const hecho = await this.api.hacer<Empleado>('/admin/equipo', 'POST', { ...v, sueldo: v.sueldo.replace(',', '.') });
    if (!hecho) {
      if (this.api.error()) this.host.nativeElement.querySelector('input')?.focus();
      return;
    }
    this.creado.emit(hecho.datos);
    this.avisos.avisar(`Diste de alta a ${hecho.datos.nombre}.`);
  }
}

type Pregunta = { tipo: 'baja'; origen: string } | { tipo: 'quitar'; correo: string; origen: string };

@Component({
  selector: 'li[app-empleado]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, Confirma],
  host: { class: 'admin-material' },
  template: `
    <div class="admin-material-cabeza">
      <h4 class="admin-proveedor-nombre">{{ e().nombre }}</h4>
      @if (!e().activo) { <span class="admin-agotado">De baja</span> }
    </div>
    <p class="admin-material-datos">
      {{ e().cargo }} · {{ e().contrato }} · {{ dinero(+e().sueldo) }} al mes<br />
      Cédula {{ e().cedula }} · {{ e().correo }} · {{ e().celular }}
    </p>
    @if (e().cuentas.length) {
      <ul class="admin-lista admin-orden-lineas" [attr.aria-label]="'Cuentas de ' + e().nombre + ' con acceso al panel'">
        @for (c of e().cuentas; track c.correo) {
          <li>
            <span>{{ c.correo }}<small>entra como {{ c.rol.toLowerCase() }}{{ c.activa ? '' : ' (cuenta desactivada)' }}</small></span>
            @if (c.correo === miCorreo()) {
              <small>tu cuenta</small>
            } @else {
              <button class="admin-ver-mov" type="button" [attr.data-origen]="'q-' + c.correo" [attr.aria-disabled]="api.trabajando() || null"
                      [attr.aria-label]="'Quitar el acceso al panel de ' + c.correo"
                      (click)="armar({ tipo: 'quitar', correo: c.correo, origen: 'q-' + c.correo })">Quitar acceso</button>
            }
          </li>
        }
      </ul>
    } @else {
      <p class="admin-vacio">Sin acceso al panel: ninguna cuenta del sitio está ligada a {{ e().nombre }}.</p>
    }

    @if (e().activo) {
      <div class="admin-acciones">
        <button class="admin-ver-mov" type="button" data-origen="acceso" [attr.aria-expanded]="abierto() === 'acceso'"
                [attr.aria-label]="'Dar acceso al panel a ' + e().nombre" (click)="abrir('acceso')">{{ e().cuentas.length ? 'Dar acceso a otra cuenta' : 'Dar acceso' }}</button>
        <button class="admin-ver-mov" type="button" data-origen="datos" [attr.aria-expanded]="abierto() === 'datos'"
                [attr.aria-label]="'Cambiar el cargo, el sueldo o el cantón de ' + e().nombre" (click)="abrir('datos')">Cargo, sueldo y cantón</button>
        @if (!esYo()) {
          <button class="admin-cancelar" type="button" data-origen="baja" [attr.aria-disabled]="api.trabajando() || null"
                  [attr.aria-label]="'Dar de baja a ' + e().nombre" (click)="armar({ tipo: 'baja', origen: 'baja' })">Dar de baja</button>
        }
      </div>
    }

    @if (abierto() === 'acceso') {
      <form class="admin-campos admin-vende-form" [formGroup]="acceso" (ngSubmit)="darAcceso()" (input)="api.error.set('')" novalidate
            [attr.aria-label]="'Dar acceso al panel a ' + e().nombre">
        <label class="admin-campo"><span>Correo de su cuenta del sitio</span><input type="email" autocomplete="off" formControlName="correo" /></label>
        <label class="admin-campo"><span>Entra como</span>
          <select formControlName="rol"><option>Empleado</option><option>Administrador</option></select>
        </label>
        <button class="cuenta-pedido-otra admin-guardar" type="submit" [attr.aria-disabled]="api.trabajando() || null">Dar acceso</button>
      </form>
    }
    @if (abierto() === 'datos') {
      <form class="admin-campos admin-vende-form" [formGroup]="datos" (ngSubmit)="guardarDatos()" (input)="api.error.set('')" (change)="api.error.set('')"
            novalidate [attr.aria-label]="'Cargo, sueldo y cantón de ' + e().nombre">
        <label class="admin-campo"><span>Cargo</span>
          <select formControlName="cargo">@for (c of cargos(); track c.codigo) { <option [value]="c.codigo">{{ c.nombre }}</option> }</select>
        </label>
        <label class="admin-campo"><span>Sueldo mensual ($)</span><input type="text" inputmode="decimal" formControlName="sueldo" /></label>
        <label class="admin-campo"><span>Cantón donde vive</span>
          <select formControlName="canton">@for (c of cantones(); track c.codigo) { <option [value]="c.codigo">{{ c.nombre }}</option> }</select>
        </label>
        <button class="cuenta-pedido-otra admin-guardar" type="submit" [attr.aria-disabled]="api.trabajando() || null">Guardar</button>
      </form>
    }

    @if (pregunta(); as p) {
      <app-confirma [etiqueta]="'Confirmar sobre ' + e().nombre" [peligro]="true" [trabajando]="api.trabajando()"
                    [texto]="p.tipo === 'baja' ? '¿Dar de baja a ' + e().nombre + '? Sus cuentas dejan de entrar al panel.' : '¿Quitar el acceso al panel de ' + p.correo + '? Vuelve a ser una cuenta de cliente.'"
                    [si]="p.tipo === 'baja' ? 'Sí, dar de baja' : 'Sí, quitar el acceso'"
                    (confirmar)="confirmar(p)" (dejar)="dejar($event)" />
    }
    @if (api.error()) { <p class="admin-error" role="alert">{{ api.error() }}</p> }
  `,
})
export class EmpleadoItem implements OnInit {
  readonly e = input.required<Empleado>();
  readonly cargos = input.required<Opcion[]>();
  readonly cantones = input<Opcion[]>([]);
  readonly miCorreo = input('');
  readonly cambio = output<Empleado>();

  protected readonly api = new Llamada();
  protected readonly abierto = signal<'acceso' | 'datos' | null>(null);
  protected readonly pregunta = signal<Pregunta | null>(null);
  protected readonly acceso = new FormGroup({ correo: texto(), rol: texto('Empleado') });
  protected readonly datos = new FormGroup({ cargo: texto(), sueldo: texto(), canton: texto() });
  protected readonly esYo = computed(() => this.e().cuentas.some((c) => c.correo === this.miCorreo()));
  protected readonly dinero = dinero;
  private readonly avisos = inject(AvisosService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  ngOnInit(): void {
    this.datos.setValue({ cargo: this.e().cargoCodigo, sueldo: Number(this.e().sueldo).toFixed(2), canton: this.e().cantonCodigo ?? '' });
  }

  protected abrir(cual: 'acceso' | 'datos'): void {
    this.abierto.set(this.abierto() === cual ? null : cual);
    this.api.error.set('');
  }

  private async llamar(ruta: string, metodo: 'POST' | 'PUT', cuerpo: unknown, aviso: string): Promise<boolean> {
    this.pregunta.set(null);
    const hecho = await this.api.hacer<Empleado>(ruta, metodo, cuerpo);
    if (!hecho) return false;
    this.cambio.emit(hecho.datos);
    this.avisos.avisar(aviso);
    return true;
  }

  protected async darAcceso(): Promise<void> {
    const { correo, rol } = this.acceso.getRawValue();
    if (!correo.trim()) { this.api.error.set('Escribe el correo de la cuenta del sitio.'); return; }
    const e = this.e();
    const bien = await this.llamar(`/admin/equipo/${e.codigo}/cuenta`, 'PUT', { correo: correo.trim(), rol },
      `${e.nombre} tiene acceso al panel como ${rol.toLowerCase()}.`);
    if (bien) this.acceso.controls.correo.setValue('');
  }

  protected guardarDatos(): void {
    const { cargo, sueldo, canton } = this.datos.getRawValue();
    const e = this.e();
    void this.llamar(`/admin/equipo/${e.codigo}`, 'PUT', { cargo, sueldo: sueldo.trim().replace(',', '.'), ...(canton ? { canton } : {}) },
      `Guardaste a ${e.nombre}.`);
  }

  protected armar(p: Pregunta): void {
    if (this.api.trabajando()) return;
    this.pregunta.set(p);
    const e = this.e();
    this.avisos.avisar(`${p.tipo === 'baja' ? `¿Dar de baja a ${e.nombre}?` : `¿Quitar el acceso de ${p.correo}?`} Pulsa «Sí» para confirmar o Escape para dejarlo.`);
  }

  // El foco vuelve al botón que la armó (cada uno lleva su data-origen).
  protected dejar(volver: boolean): void {
    const origen = this.pregunta()?.origen;
    this.pregunta.set(null);
    if (volver && origen) {
      enfocarLuego(this.injector, () => {
        const b = [...this.host.nativeElement.querySelectorAll<HTMLElement>('[data-origen]')].find((x) => x.dataset['origen'] === origen);
        return b ? new ElementRef(b) : undefined;
      });
    }
  }

  protected confirmar(p: Pregunta): void {
    const e = this.e();
    if (p.tipo === 'baja') void this.llamar(`/admin/equipo/${e.codigo}`, 'PUT', { activo: false }, `${e.nombre} quedó de baja.`);
    else void this.llamar(`/admin/equipo/${e.codigo}/cuenta/quitar`, 'POST', { correo: p.correo }, `${p.correo} ya no entra al panel.`);
  }
}

@Component({
  selector: 'app-admin-equipo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Seccion, NuevoEmpleado, EmpleadoItem],
  template: `
    <app-seccion id="admin-equipo" titulo="Equipo" que="el equipo" [carga]="carga">
      @if (carga.datos(); as d) {
        <p class="admin-nota">Para dar acceso al panel, la persona crea primero su cuenta en el sitio con su correo; aquí se la liga a su ficha de empleado.</p>
        <p class="admin-nota">Comprar, recibir, hornear y pagar necesitan que tu cuenta esté ligada a una ficha. Si aún no tienes la tuya, créala con «Nuevo empleado» y, en tu ficha, usa «Dar acceso» con tu correo y el rol que ya tienes.</p>
        @if (nuevo()) {
          <app-nuevo-empleado [cargos]="d.cargos" [cantones]="d.cantones" (cerrar)="cerrar()" (creado)="creado($event)" />
        } @else {
          <button #boton class="cuenta-pedido-otra admin-guardar" type="button" (click)="nuevo.set(true)">Nuevo empleado</button>
        }
        <h3 class="admin-subtitulo">Empleados</h3>
        <ul class="admin-materiales">
          @for (e of d.empleados; track e.codigo) {
            <li app-empleado [e]="e" [cargos]="d.cargos" [cantones]="d.cantones" [miCorreo]="miCorreo()" (cambio)="reemplazar($event)"></li>
          }
        </ul>
      }
    </app-seccion>
  `,
})
export class EquipoAdmin {
  protected readonly carga = cargar<DatosEquipo>('/admin/equipo');
  protected readonly nuevo = signal(false);
  private readonly auth = inject(AuthService);
  protected readonly miCorreo = computed(() => (this.auth.cuenta()?.correo ?? '').toLowerCase());
  private readonly boton = viewChild<ElementRef<HTMLElement>>('boton');
  private readonly injector = inject(Injector);

  protected cerrar(): void {
    this.nuevo.set(false);
    enfocarLuego(this.injector, () => this.boton());
  }

  protected creado(e: Empleado): void {
    const d = this.carga.datos()!;
    this.carga.ponerDatos({ ...d, empleados: [...d.empleados, e] });
    this.cerrar();
  }

  protected reemplazar(e: Empleado): void {
    const d = this.carga.datos()!;
    this.carga.ponerDatos({ ...d, empleados: d.empleados.map((x) => (x.codigo === e.codigo ? e : x)) });
  }
}
