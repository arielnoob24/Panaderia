import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { AvisosService } from '../../../core/avisos.service';
import { vieneDePagar } from '../../../core/cuenta/donde-venia';
import { CADUCO_RECUPERAR, REENVIO, fallaClave, fallaCorreo } from '../../../core/cuenta/reglas-cuenta';
import { enterAvanza } from '../../../shared/formularios/enter-avanza';
import { limpiarLinea, regla, textoDe } from '../../../shared/formularios/validadores';
import { CampoCuenta } from '../comun/campo-cuenta';
import { CasillasCodigo } from '../comun/casillas-codigo';
import { MarcoCuenta } from '../comun/marco-cuenta';
import { ReglasClave } from '../comun/reglas-clave';
import { reloj } from '../comun/reloj';
import { terminarEntrada } from '../comun/terminar-entrada';

// ---- /cuenta/recuperar --------------------------------------------------------------
// Como frontend/src/cuenta/Recuperar.jsx: cambiar la contraseña olvidada con
// un código al correo, en tres pasos en la misma vista:
//   correo  el de la cuenta; si no la hay, se sigue igual y no llega nada
//   código  las 6 casillas; 10 minutos, 5 intentos, otro cada 60 s
//   clave   la nueva con sus 4 requisitos y repetirla
// Al terminar, la sesión queda abierta (la API devuelve el token).
//
// Diferencia con React: la API comprueba el código junto con la contraseña
// nueva (POST /auth/recuperar/verificar), así que el paso del código solo
// mira el largo, el plazo y los intentos; si el código no era, se sabe al
// cambiar la contraseña, y se vuelve a las casillas con un intento menos.
// El paso en que se está lo guarda AuthService: salir y volver no lo pierde.
// Sin el deslizamiento entre pasos de Motion (PasoQueCambia.jsx).
const iguales = (c: AbstractControl) => (c.parent && c.value !== c.parent.get('clave')?.value ? { regla: 'Las dos no son iguales.' } : null);

@Component({
  selector: 'app-recuperar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, MarcoCuenta, CampoCuenta, CasillasCodigo, ReglasClave],
  templateUrl: './recuperar.html',
})
export class Recuperar {
  protected readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);
  private readonly terminar = terminarEntrada();
  protected readonly pagar = vieneDePagar();
  private readonly ahora = reloj();

  protected readonly paso = computed(() => {
    const r = this.auth.recuperacion();
    if (!r?.enCurso) return 'correo';
    return r.listo ? 'clave' : 'codigo';
  });
  protected readonly quedan = computed(() => {
    const r = this.auth.recuperacion();
    return r ? Math.max(0, Math.min(REENVIO, REENVIO - Math.floor((this.ahora() - r.enviadoEn) / 1000))) : 0;
  });

  protected readonly correo = new FormControl(
    String(this.auth.recuperacion()?.correo || (history.state as { correo?: string } | null)?.correo || ''),
    { nonNullable: true, validators: regla(fallaCorreo) },
  );
  protected readonly claves = new FormGroup({
    clave: new FormControl('', { nonNullable: true, validators: regla(fallaClave, false) }),
    repite: new FormControl('', { nonNullable: true, validators: iguales }),
  });
  private readonly valores = signal(this.claves.getRawValue());

  protected readonly errorCorreo = signal('');
  protected readonly errorCodigo = signal('');
  protected readonly intentado = signal(false);
  protected readonly aviso = signal('');
  protected readonly ocupado = signal(false);

  private readonly caja = viewChild<ElementRef<HTMLElement>>('caja');
  private readonly campoCorreo = viewChild<CampoCuenta>('campoCorreo');
  private readonly casillas = viewChild<CasillasCodigo>('casillas');
  private readonly campoClave = viewChild<CampoCuenta>('campoClave');
  private readonly campoRepite = viewChild<CampoCuenta>('campoRepite');

  constructor() {
    // Un código de más de 10 minutos no abre el paso de la clave.
    if (this.auth.caducoSiToca()) this.aviso.set(CADUCO_RECUPERAR);
    this.correo.valueChanges.subscribe(() => { if (this.errorCorreo()) this.errorCorreo.set(textoDe(this.correo)); });
    this.claves.controls.clave.valueChanges.subscribe(() => this.claves.controls.repite.updateValueAndValidity({ emitEvent: false }));
    this.claves.valueChanges.subscribe(() => this.valores.set(this.claves.getRawValue()));
  }

  // Al pasar de un paso a otro, el foco va a lo primero que hay que escribir
  // en el nuevo (cuando ya está pintado).
  private enfocarLuego(): void {
    setTimeout(() => {
      const p = this.paso();
      if (p === 'correo') this.campoCorreo()?.enfocar();
      else if (p === 'codigo') this.casillas()?.enfocar(0);
      else this.campoClave()?.enfocar();
    });
  }

  // Marca el error y lleva el foco al campo; si ya estaba ahí, el lector no
  // volvería a leerlo: se dice por los avisos.
  private senalar(el: HTMLElement | undefined, texto: string): void {
    if (!el) return;
    if (document.activeElement === el) this.avisos.avisar(texto);
    else el.focus();
  }

  protected alTeclear(e: KeyboardEvent): void {
    const caja = this.caja()?.nativeElement;
    if (!caja) return;
    enterAvanza(e, caja, () => void (this.paso() === 'correo' ? this.alPedir() : this.alCambiarClave()));
  }

  // ---- Paso 1: el correo ----
  protected alDejarCorreo(): void {
    if (this.correo.value.trim()) this.errorCorreo.set(textoDe(this.correo));
  }

  protected async alPedir(): Promise<void> {
    if (this.ocupado()) return;
    const escrito = limpiarLinea(this.correo.value, 80);
    this.aviso.set('');
    const mal = textoDe(this.correo);
    this.errorCorreo.set(mal);
    if (mal) { this.senalar(this.campoCorreo()?.elemento, mal); return; }
    this.ocupado.set(true);
    const r = await this.auth.pedirRecuperar(escrito);
    this.ocupado.set(false);
    if ('aviso' in r) { this.aviso.set(r.aviso); return; }
    this.errorCodigo.set('');
    this.enfocarLuego();
    this.avisos.avisar(r.reabierto ? `Escribe el código que ya te enviamos a ${escrito}.` : `Te enviamos un código a ${escrito}.`);
  }

  // ---- Paso 2: el código ----
  protected alCambiarCodigo(c: { codigo: string; comprobar: boolean }): void {
    if (this.errorCodigo()) this.errorCodigo.set('');
    if (c.comprobar) void this.comprobar(c.codigo);
  }

  protected async comprobar(codigo: string): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    const fallo = await this.auth.comprobarRecuperar(codigo);
    this.ocupado.set(false);
    if (!fallo) {
      this.aviso.set('');
      this.intentado.set(false);
      this.enfocarLuego();
      this.avisos.avisar('Escribe tu contraseña nueva.');
      return;
    }
    this.errorCodigo.set(fallo);
    setTimeout(() => this.senalar(document.querySelector<HTMLElement>('.codigo-casilla') ?? undefined, fallo));
  }

  protected async alReenviar(): Promise<void> {
    if (this.ocupado()) return;
    this.aviso.set('');
    this.ocupado.set(true);
    const problema = await this.auth.reenviarRecuperar();
    this.ocupado.set(false);
    if (problema) { this.aviso.set(problema); return; }
    this.casillas()?.vaciar();
    this.errorCodigo.set('');
    this.casillas()?.enfocar(0);
    this.avisos.avisar('Te enviamos un código nuevo.');
  }

  protected cambiarCorreo(): void {
    this.aviso.set('');
    this.auth.olvidarRecuperar();
    this.enfocarLuego();
  }

  // ---- Paso 3: la contraseña nueva ----
  protected errorClave(): string {
    this.valores();
    return this.intentado() ? textoDe(this.claves.controls.clave) : '';
  }

  protected errorRepite(): string {
    this.valores();
    return this.intentado() || this.claves.controls.repite.value ? textoDe(this.claves.controls.repite) : '';
  }

  protected async alCambiarClave(): Promise<void> {
    if (this.ocupado()) return;
    this.aviso.set('');
    this.intentado.set(true);
    const { clave, repite } = this.claves.controls;
    if (clave.invalid) { this.senalar(this.campoClave()?.elemento, textoDe(clave)); return; }
    if (repite.invalid) { this.senalar(this.campoRepite()?.elemento, textoDe(repite)); return; }
    this.ocupado.set(true);
    const r = await this.auth.cambiarClave(clave.value);
    this.ocupado.set(false);
    if ('hecho' in r) {
      this.terminar(r.direccion, `Contraseña cambiada. Iniciaste sesión como ${r.nombre}.`);
      return;
    }
    if ('alCodigo' in r && r.alCodigo) {
      // El código no era: vuelve a sus casillas con el error debajo.
      this.errorCodigo.set(r.aviso);
      this.enfocarLuego();
      return;
    }
    if ('alCorreo' in r && r.alCorreo) this.enfocarLuego();
    this.aviso.set(r.aviso);
    this.avisos.avisar(r.aviso);
  }
}
