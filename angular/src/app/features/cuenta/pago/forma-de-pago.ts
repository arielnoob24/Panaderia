import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService, Cuenta } from '../../../core/auth/auth.service';
import { AvisosService } from '../../../core/avisos.service';
import { BotonGuardar } from '../comun/boton-guardar';
import { MarcoCuenta } from '../comun/marco-cuenta';

// ---- /cuenta/pago: Forma de pago ----------------------------------------------------
// Como frontend/src/cuenta/MiFormaDePago.jsx y FormaDePago.jsx: Efectivo o
// Tarjeta. Es una preferencia: /confirmar empieza con ella y ahí se puede
// cambiar. Se guarda con PUT /cuenta, mandando el resto de los datos tal cual.
// Números de tarjeta no se guardan.
@Component({
  selector: 'app-forma-de-pago',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, MarcoCuenta, BotonGuardar],
  template: `
    <app-marco-cuenta paso="pago" titulo="Forma de pago">
      <div class="cuenta-formulario">
        <div class="cuenta-cuerpo">
          <div class="cuenta-forma-pago">
            <fieldset class="cuenta-metodos" aria-describedby="cuenta-pagos-dicho">
              <legend class="cuenta-metodos-leyenda">Forma de pago preferida</legend>
              <p class="cuenta-pagos-dicho" id="cuenta-pagos-dicho">Lo dejamos marcado en cada pedido, y al confirmarlo puedes cambiarlo.</p>
              <label class="cuenta-metodo">
                <input type="radio" name="cuenta-metodo" value="efectivo" [formControl]="metodo" />
                <span class="cuenta-metodo-caja">
                  <svg class="cuenta-icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="2.8" y="6.5" width="18.4" height="11" rx="1.8" /><circle cx="12" cy="12" r="2.6" /><path d="M6 9.5v5M18 9.5v5" /></svg>
                  <span><strong>Efectivo</strong><small>Al retirar en el local o al recibir en tu puerta.</small></span>
                </span>
              </label>
              <label class="cuenta-metodo">
                <input type="radio" name="cuenta-metodo" value="tarjeta" [formControl]="metodo" />
                <span class="cuenta-metodo-caja">
                  <svg class="cuenta-icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="5.5" width="18" height="13" rx="2.2" /><path d="M3 10h18" /><path d="M6.5 15h3.5" /></svg>
                  <span><strong>Tarjeta</strong><small>Crédito o débito. La escribes al pagar.</small></span>
                </span>
              </label>
            </fieldset>
            <p class="cuenta-maqueta">
              <strong>No guardamos tarjetas.</strong> Sin un servidor seguro no hay dónde tenerlas bien guardadas, así que la
              tarjeta se escribe en cada pago y se borra al terminar.
            </p>
          </div>
        </div>
        <div class="cuenta-pie">
          <p class="cuenta-aviso" role="alert" [hidden]="!aviso()">@if (aviso()) { <span class="texto-suave">{{ aviso() }}</span> }</p>
          <button app-boton-guardar #guardar [ocupado]="ocupado()" (pulsar)="alGuardar()"></button>
          <a class="cuenta-salir cuenta-volver-datos" routerLink="/cuenta">Volver a mis datos</a>
        </div>
      </div>
    </app-marco-cuenta>
  `,
})
export class FormaDePago {
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);
  // La forma de pago, en un control del formulario reactivo.
  protected readonly metodo = new FormControl<Cuenta['metodo']>(this.auth.cuenta()?.metodo ?? 'efectivo', { nonNullable: true });
  protected readonly aviso = signal('');
  protected readonly ocupado = signal(false);
  private readonly guardar = viewChild.required<BotonGuardar>('guardar');

  constructor() {
    // Al cambiar de opción se quitan el aviso y el "Guardado" de antes.
    this.metodo.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.aviso.set('');
      this.guardar().olvidar();
    });
  }

  protected async alGuardar(): Promise<void> {
    const c = this.auth.cuenta();
    if (this.ocupado() || !c) return;
    this.ocupado.set(true);
    const problema = await this.auth.editar({ nombre: c.nombre, telefono: c.telefono, direccion: c.direccion, metodo: this.metodo.value === 'tarjeta' ? 'tarjeta' : 'efectivo' });
    this.ocupado.set(false);
    if (problema) { this.aviso.set(problema); return; }
    this.aviso.set('');
    this.guardar().hecho();
    this.avisos.avisar('Guardamos tu forma de pago.');
  }
}
