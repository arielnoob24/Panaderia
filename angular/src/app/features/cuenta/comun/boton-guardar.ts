import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, output, signal } from '@angular/core';

// ---- "Guardar los cambios" que pasa a "Guardado ✓" -------------------------------
// El botón de Mis datos y de Forma de pago: tras guardar dice "Guardado ✓"
// 2 segundos (lo que oye el lector es el aviso "Guardamos..."). Quien lo usa
// llama a hecho() al guardar y a olvidar() si se vuelve a tocar algo. Sin el
// fundido de Motion: el rótulo cambia en el acto.
const GUARDADO_MS = 2000;

@Component({
  selector: 'app-boton-guardar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `:host { display: contents; }`,
  template: `
    <button class="button button-yellow cuenta-guardar" [class.is-guardado]="guardado()" type="button"
            [attr.aria-disabled]="ocupado()" (click)="pulsar.emit()">
      <span class="cuenta-guardar-rotulo">{{ guardado() ? 'Guardado ✓' : 'Guardar los cambios' }}</span>
    </button>
  `,
})
export class BotonGuardar {
  readonly ocupado = input(false);
  readonly pulsar = output<void>();
  protected readonly guardado = signal(false);
  private reloj = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => window.clearTimeout(this.reloj));
  }

  // Guardar otra vez dentro de los 2 s los vuelve a contar desde ahí.
  hecho(): void {
    window.clearTimeout(this.reloj);
    this.guardado.set(true);
    this.reloj = window.setTimeout(() => this.guardado.set(false), GUARDADO_MS);
  }

  olvidar(): void {
    window.clearTimeout(this.reloj);
    this.guardado.set(false);
  }
}
