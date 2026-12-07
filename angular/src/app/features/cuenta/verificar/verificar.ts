import { ChangeDetectionStrategy, Component, computed, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService, Pendiente } from '../../../core/auth/auth.service';
import { AvisosService } from '../../../core/avisos.service';
import { vieneDePagar } from '../../../core/cuenta/donde-venia';
import { AVISO_SIN_CORREO, MOTIVO_SIN_CORREO, REENVIO } from '../../../core/cuenta/reglas-cuenta';
import { CasillasCodigo } from '../comun/casillas-codigo';
import { MarcoCuenta } from '../comun/marco-cuenta';
import { reloj } from '../comun/reloj';
import { terminarEntrada } from '../comun/terminar-entrada';

// ---- /cuenta/verificar ----------------------------------------------------------------
// Como frontend/src/cuenta/Verificar.jsx: el código de 6 cifras que la API
// manda al correo (POST /auth/verificar) y "Enviar otro código" cada 60 s.
// Sin una cuenta esperando su código, el guard lleva a entrar.
//
// El error del código va debajo de las casillas (aria-describedby) y el foco
// vuelve a la primera: al llegar ahí el lector lo lee.
//
// Otro código se pide con POST /auth/reenviar, que solo lleva el correo:
// sirve después de recargar y al llegar desde "Iniciar sesión" con una
// cuenta que todavía no se verificó.
@Component({
  selector: 'app-verificar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MarcoCuenta, CasillasCodigo],
  template: `
    <app-marco-cuenta paso="verificar" titulo="Verificar tu correo">
      <div class="cuenta-formulario">
        <div class="cuenta-cuerpo">
          <p class="codigo-dicho">
            Escribe el código de 6 cifras que enviamos a <strong class="codigo-correo">{{ pendiente().correo }}</strong>.
          </p>
          <p class="codigo-estado" role="status">{{ estadoEnvio() }}</p>
          <app-casillas-codigo #casillas idError="cuenta-codigo-error" [mal]="!!error()"
                               (cambio)="alCambiar($event)" (enter)="comprobar($event)" />
          <p class="cuenta-campo-error codigo-error" id="cuenta-codigo-error" [hidden]="!error()">
            @if (error()) { <span class="texto-suave">{{ error() }}</span> }
          </p>
          <button class="codigo-reenviar" type="button" [disabled]="quedan() > 0" (click)="alReenviar()">
            {{ quedan() > 0 ? 'Enviar otro código en ' + quedan() + 's' : 'Enviar otro código' }}
          </button>
        </div>
        <div class="cuenta-pie">
          <button class="button button-yellow cuenta-verificar" type="button" (click)="comprobar(casillas.codigo)">Verificar el correo</button>
          <button class="cuenta-cambiar" type="button" (click)="cambiarCorreo()">Cambiar el correo</button>
        </div>
      </div>
    </app-marco-cuenta>
  `,
})
export class Verificar {
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  private readonly terminar = terminarEntrada();
  private readonly pagar = vieneDePagar();
  private readonly ahora = reloj();
  private readonly casillas = viewChild.required<CasillasCodigo>('casillas');

  // Al verificar, la cuenta deja de estar pendiente y la vista se queda
  // hasta que llega la siguiente: mientras, enseña la última que hubo.
  private ultima = this.auth.pendiente() as Pendiente;
  protected readonly pendiente = computed(() => {
    const p = this.auth.pendiente();
    if (p) this.ultima = p;
    return this.ultima;
  });
  // La espera se cuenta desde que salió el último código, que vive en la
  // sesión: salir de la vista y volver no la reinicia.
  protected readonly quedan = computed(() =>
    Math.max(0, Math.min(REENVIO, REENVIO - Math.floor((this.ahora() - this.pendiente().enviadoEn) / 1000))));

  protected readonly error = signal('');
  protected readonly ocupado = signal(false);
  private readonly fallo = signal('');

  protected readonly estadoEnvio = computed(() => {
    if (this.fallo()) return this.fallo();
    if (this.pendiente().envio === 'fallo') return MOTIVO_SIN_CORREO;
    if (this.pendiente().envio === 'desde-entrar') {
      return 'Tu cuenta todavía no está verificada. Usa el código que te enviamos al crearla, o pide otro.';
    }
    if (this.ocupado()) return 'Comprobando el código…';
    return 'Código enviado. Si no lo ves, mira en la carpeta de spam.';
  });

  protected alCambiar(c: { codigo: string; comprobar: boolean }): void {
    // Mientras se escribe no se riñe: el error se va al tocar una casilla.
    if (this.error()) this.error.set('');
    if (c.comprobar) void this.comprobar(c.codigo);
  }

  protected async comprobar(codigo: string): Promise<void> {
    if (this.ocupado()) return;
    const { nombre, direccion } = this.pendiente();
    this.ocupado.set(true);
    const fallo = await this.auth.verificar(codigo);
    this.ocupado.set(false);
    if (fallo) {
      // El error se escribe antes de mover el foco, para que se lea al llegar.
      // Si el foco ya estaba en la primera, no se movería: va por los avisos.
      this.error.set(fallo);
      const primera = document.querySelector('.codigo-casilla');
      if (document.activeElement === primera) this.avisos.avisar(fallo);
      else setTimeout(() => this.casillas().enfocar(0));
      return;
    }
    this.terminar(direccion, nombre ? `Correo verificado. Iniciaste sesión como ${nombre}.` : 'Correo verificado. Iniciaste sesión.');
  }

  protected async alReenviar(): Promise<void> {
    this.casillas().vaciar();
    this.error.set('');
    this.casillas().enfocar(0);
    const problema = await this.auth.reenviar();
    this.fallo.set(problema);
    if (problema) { this.avisos.avisar(problema); return; }
    this.avisos.avisar(this.pendiente().envio === 'fallo' ? AVISO_SIN_CORREO : 'Te enviamos un código nuevo.');
  }

  protected cambiarCorreo(): void {
    void this.router.navigateByUrl('/cuenta/crear', { state: { pagar: this.pagar } });
  }
}
