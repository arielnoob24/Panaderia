import { ChangeDetectionStrategy, Component, ElementRef, inject, signal, viewChild, viewChildren } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { AvisosService } from '../../../core/avisos.service';
import { vieneDePagar } from '../../../core/cuenta/donde-venia';
import { avisoFaltan, fallaClave, fallaCorreo, fallaNombre, fallaTelefono, soloNueve } from '../../../core/cuenta/reglas-cuenta';
import { enterAvanza } from '../../../shared/formularios/enter-avanza';
import { limpiarLinea, regla, textoDe } from '../../../shared/formularios/validadores';
import { CampoCuenta } from '../comun/campo-cuenta';
import { MarcoCuenta } from '../comun/marco-cuenta';
import { ReglasClave } from '../comun/reglas-clave';

// ---- /cuenta/crear -------------------------------------------------------------------
// Como frontend/src/cuenta/CrearCuenta.jsx: nombre con apellido, correo,
// teléfono de 9 cifras que empieza por 9 (+593 delante), dirección opcional,
// contraseña con sus 4 requisitos visibles mientras se escribe, y repetirla.
// Va a POST /auth/registro y de ahí a verificar el correo: la cuenta no está
// dentro hasta probar que el correo es suyo.
//
// Cada campo elige cuándo se le puede reñir: nombre, correo y teléfono al
// salir de ellos; la contraseña solo al intentar crear la cuenta (la lista
// ya dice lo que falta); la repetición mientras se escribe, callada si está vacía.
const ORDEN = ['nombre', 'correo', 'telefono', 'direccion', 'clave', 'repite'] as const;
type Campo = (typeof ORDEN)[number];

// La repetición se compara con la contraseña del mismo formulario.
const iguales = (c: AbstractControl) => (c.parent && c.value !== c.parent.get('clave')?.value ? { regla: 'Las dos no son iguales.' } : null);

@Component({
  selector: 'app-crear',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, MarcoCuenta, CampoCuenta, ReglasClave],
  template: `
    <app-marco-cuenta paso="crear" titulo="Crear cuenta">
      <div #caja class="cuenta-formulario" (keydown)="alTeclear($event)">
        <div class="cuenta-cuerpo">
          <p class="cuenta-maqueta">
            Te llega un código a tu correo para verificar la cuenta. No uses una contraseña que tengas en otro sitio.
          </p>
          <div class="cuenta-crear-columnas">
            <div class="cuenta-crear-datos">
              <app-campo-cuenta #campo id="nombre" etiqueta="Nombre y apellido" autocompletar="name" [largo]="60" ayuda="María Pérez"
                                [control]="form.controls.nombre" [error]="errorDe('nombre')" (dejar)="tocar('nombre')" />
              <app-campo-cuenta #campo id="correo" etiqueta="Correo" tipo="email" autocompletar="email" [largo]="80" ayuda="tu@correo.com"
                                [control]="form.controls.correo" [error]="errorDe('correo')" (dejar)="tocar('correo')" />
              <!-- Sin maxlength: recortaría lo pegado (0991234567, +593 99...) antes de quitarle el prefijo. -->
              <app-campo-cuenta #campo id="telefono" etiqueta="Teléfono" tipo="tel" teclado="numeric" autocompletar="tel-national"
                                ayuda="990001122" prefijo="+593" [control]="form.controls.telefono" [error]="errorDe('telefono')" (dejar)="tocar('telefono')" />
              <app-campo-cuenta #campo id="direccion" etiqueta="Dirección" autocompletar="street-address" [largo]="80"
                                ayuda="Calle, número y una referencia" [opcional]="true" [control]="form.controls.direccion" (dejar)="tocar('direccion')" />
            </div>
            <div class="cuenta-crear-clave">
              <app-campo-cuenta #campo id="clave" etiqueta="Contraseña" [clave]="true" autocompletar="new-password" [largo]="40"
                                describe="cuenta-clave-reglas" [control]="form.controls.clave" [error]="errorDe('clave')">
                <app-reglas-clave id="cuenta-clave-reglas" [clave]="form.controls.clave.value" />
              </app-campo-cuenta>
              <app-campo-cuenta #campo id="repite" etiqueta="Repite la contraseña" [clave]="true" autocompletar="new-password" [largo]="40"
                                [control]="form.controls.repite" [error]="errorDe('repite')" />
            </div>
          </div>
        </div>
        <div class="cuenta-pie">
          <p class="cuenta-aviso" role="alert" [hidden]="!aviso()">@if (aviso()) { <span class="texto-suave">{{ aviso() }}</span> }</p>
          <button class="button button-yellow cuenta-crear" type="button" [attr.aria-disabled]="ocupado()" (click)="alCrear()">Crear la cuenta</button>
          <p class="cuenta-otro-paso">
            ¿Ya tienes cuenta? <a class="cuenta-otro-enlace" routerLink="/cuenta/entrar" [state]="{ pagar: pagar }">Inicia sesión</a>
          </p>
        </div>
      </div>
    </app-marco-cuenta>
  `,
})
export class Crear {
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  protected readonly pagar = vieneDePagar();

  // Si se vuelve de verificar con "Cambiar el correo", lo escrito sigue
  // ahí; las contraseñas no, que no se guardan en ninguna parte.
  private readonly antes = this.auth.pendiente();
  protected readonly form = new FormGroup({
    nombre: new FormControl(this.antes?.nombre ?? '', { nonNullable: true, validators: regla(fallaNombre) }),
    correo: new FormControl(this.antes?.correo ?? '', { nonNullable: true, validators: regla(fallaCorreo) }),
    telefono: new FormControl(this.antes?.telefono ?? '', { nonNullable: true, validators: regla(fallaTelefono) }),
    direccion: new FormControl(this.antes?.direccion ?? '', { nonNullable: true }),
    clave: new FormControl('', { nonNullable: true, validators: regla(fallaClave, false) }),
    repite: new FormControl('', { nonNullable: true, validators: iguales }),
  });

  private readonly tocados = signal(new Set<Campo>());
  private readonly intentado = signal(false);
  // Cambia con cada tecla: así la plantilla vuelve a mirar los errores.
  private readonly valores = signal(this.form.getRawValue());
  protected readonly aviso = signal('');
  protected readonly ocupado = signal(false);

  private readonly caja = viewChild.required<ElementRef<HTMLElement>>('caja');
  private readonly campos = viewChildren<CampoCuenta>('campo');

  constructor() {
    const { telefono, repite } = this.form.controls;
    // La repetición se vuelve a comparar si cambia la contraseña.
    this.form.controls.clave.valueChanges.subscribe(() => repite.updateValueAndValidity({ emitEvent: false }));
    // El teléfono solo admite cifras. El 0 de 09... se lo come el +593.
    telefono.valueChanges.subscribe((v) => {
      const n = soloNueve(v);
      if (n !== v) telefono.setValue(n, { emitEvent: false });
    });
    this.form.valueChanges.subscribe(() => this.valores.set(this.form.getRawValue()));
  }

  protected errorDe(campo: Campo): string {
    this.valores();
    const toca = campo === 'clave'
      ? this.intentado()
      : this.intentado() || this.tocados().has(campo) || (campo === 'repite' && !!this.form.controls.repite.value);
    return toca ? textoDe(this.form.controls[campo]) : '';
  }

  protected tocar(campo: Campo): void {
    if (!this.tocados().has(campo)) this.tocados.update((t) => new Set(t).add(campo));
  }

  protected alTeclear(e: KeyboardEvent): void {
    enterAvanza(e, this.caja().nativeElement, () => void this.alCrear());
  }

  protected async alCrear(): Promise<void> {
    if (this.ocupado()) return;
    const malos = ORDEN.filter((c) => this.form.controls[c].invalid);
    this.intentado.set(true);
    this.aviso.set(malos.length ? avisoFaltan(malos.length) : '');
    if (malos.length) { this.campos()[ORDEN.indexOf(malos[0])].enfocar(); return; }
    // Lo escrito, limpio; las contraseñas van tal cual.
    const v = this.form.getRawValue();
    const d = {
      nombre: limpiarLinea(v.nombre, 60), correo: limpiarLinea(v.correo, 80), telefono: v.telefono,
      direccion: limpiarLinea(v.direccion, 80), clave: v.clave,
    };
    this.ocupado.set(true);
    const problema = await this.auth.crear(d);
    this.ocupado.set(false);
    if (problema) { this.aviso.set(problema); return; }
    void this.router.navigateByUrl('/cuenta/verificar', { replaceUrl: true, state: { pagar: this.pagar } });
    this.avisos.avisar(`Te enviamos un código a ${d.correo}.`);
  }
}
