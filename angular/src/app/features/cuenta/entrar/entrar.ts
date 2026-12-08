import { ChangeDetectionStrategy, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { AvisosService } from '../../../core/avisos.service';
import { motivoDeEntrar, vieneDePagar } from '../../../core/cuenta/donde-venia';
import { fallaCorreo } from '../../../core/cuenta/reglas-cuenta';
import { enterAvanza } from '../../../shared/formularios/enter-avanza';
import { limpiarLinea, regla, textoDe } from '../../../shared/formularios/validadores';
import { CampoCuenta } from '../comun/campo-cuenta';
import { MarcoCuenta } from '../comun/marco-cuenta';
import { terminarEntrada } from '../comun/terminar-entrada';

// ---- /cuenta/entrar ---------------------------------------------------------------
// Como frontend/src/cuenta/Entrar.jsx. Correo y contraseña contra
// POST /auth/login de la API. Con la sesión ya abierta, el guard lleva a Mis datos.
//
// Cuándo sale cada error, como en React: el correo se revisa al salir del
// campo (vacío no se marca, puede que solo se esté pasando) y, si ya salió
// marcado, sigue lo que se escribe; la contraseña se marca al intentar
// entrar y se limpia al corregirla. Que el correo o la contraseña no sean
// los de una cuenta se sabe al pulsar "Iniciar sesión", y se dice en la
// región de avisos (la API da el mismo texto para los dos casos).
@Component({
  selector: 'app-entrar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, MarcoCuenta, CampoCuenta],
  template: `
    <app-marco-cuenta paso="entrar" titulo="Iniciar sesión">
      <div #caja class="cuenta-formulario" (keydown)="alTeclear($event)">
        <div class="cuenta-cuerpo">
          @if (motivo) { <p class="cuenta-motivo" role="status">{{ motivo }}</p> }
          <p class="cuenta-maqueta">Puedes entrar con tu cuenta desde cualquier navegador o teléfono.</p>
          <app-campo-cuenta #campoCorreo id="entrar-correo" etiqueta="Correo" tipo="email" autocompletar="email" [largo]="80"
                            ayuda="tu@correo.com" [control]="form.controls.correo" [error]="errorCorreo()" (dejar)="alDejarCorreo()" />
          <app-campo-cuenta #campoClave id="entrar-clave" etiqueta="Contraseña" [clave]="true" autocompletar="current-password" [largo]="40"
                            [control]="form.controls.clave" [error]="errorClave()" />
          <p class="cuenta-olvide">
            <a class="cuenta-otro-enlace cuenta-olvide-enlace" routerLink="/cuenta/recuperar"
               [state]="{ pagar: pagar, correo: form.controls.correo.value.trim() }">¿Olvidaste tu contraseña?</a>
          </p>
        </div>
        <div class="cuenta-pie">
          <p class="cuenta-aviso" role="alert" [hidden]="!aviso()">@if (aviso()) { <span class="texto-suave">{{ aviso() }}</span> }</p>
          <button class="button button-yellow cuenta-entrar" type="button" [attr.aria-disabled]="ocupado()" (click)="alEntrar()">Iniciar sesión</button>
          <p class="cuenta-otro-paso">
            ¿No tienes cuenta? <a class="cuenta-otro-enlace" routerLink="/cuenta/crear" [state]="{ pagar: pagar }">Créala</a>
          </p>
        </div>
      </div>
    </app-marco-cuenta>
  `,
})
export class Entrar {
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  private readonly terminar = terminarEntrada();
  protected readonly pagar = vieneDePagar();
  // La página que obligó a entrar, dicha arriba del formulario.
  protected readonly motivo = vieneDePagar() ? 'Inicia sesión para pagar tu pedido.' : motivoDeEntrar();

  protected readonly form = new FormGroup({
    correo: new FormControl('', { nonNullable: true, validators: regla(fallaCorreo) }),
    clave: new FormControl('', { nonNullable: true }),
  });
  protected readonly errorCorreo = signal('');
  protected readonly errorClave = signal('');
  protected readonly aviso = signal('');
  protected readonly ocupado = signal(false);

  private readonly caja = viewChild.required<ElementRef<HTMLElement>>('caja');
  private readonly campoCorreo = viewChild.required<CampoCuenta>('campoCorreo');
  private readonly campoClave = viewChild.required<CampoCuenta>('campoClave');

  constructor() {
    // Si el correo ya salió marcado, el error sigue a lo que se escribe; la
    // contraseña se limpia al corregirla.
    this.form.controls.correo.valueChanges.subscribe(() => {
      if (this.errorCorreo()) this.errorCorreo.set(textoDe(this.form.controls.correo));
    });
    this.form.controls.clave.valueChanges.subscribe(() => this.errorClave.set(''));
  }

  protected alDejarCorreo(): void {
    if (this.form.controls.correo.value.trim()) this.errorCorreo.set(textoDe(this.form.controls.correo));
  }

  protected alTeclear(e: KeyboardEvent): void {
    enterAvanza(e, this.caja().nativeElement, () => void this.alEntrar());
  }

  protected async alEntrar(): Promise<void> {
    if (this.ocupado()) return;
    const correo = limpiarLinea(this.form.controls.correo.value, 80);
    const clave = this.form.controls.clave.value;
    this.aviso.set('');
    // Primero lo que se ve sin preguntar a nadie.
    this.errorCorreo.set(textoDe(this.form.controls.correo));
    this.errorClave.set(clave ? '' : 'Escribe tu contraseña.');
    if (this.errorCorreo()) { this.campoCorreo().enfocar(); return; }
    if (this.errorClave()) { this.campoClave().enfocar(); return; }
    this.ocupado.set(true);
    const r = await this.auth.entrar(correo, clave);
    this.ocupado.set(false);
    if ('campo' in r) {
      // La contraseña no se borra: con "Mostrar" se ve lo escrito y se corrige.
      this.errorClave.set(r.texto);
      this.avisos.avisar(r.texto);
      this.campoClave().enfocar();
      return;
    }
    if ('aviso' in r) { this.aviso.set(r.aviso); return; }
    if ('sinVerificar' in r) {
      this.avisos.avisar(r.texto);
      void this.router.navigateByUrl('/cuenta/verificar', { state: { pagar: this.pagar } });
      return;
    }
    this.terminar(r.direccion, `Iniciaste sesión como ${r.nombre}.`);
  }
}
