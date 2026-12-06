import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, output, signal } from '@angular/core';

// ---- "Guardar los cambios" que pasa a "Guardado ✓" -------------------------------
// El botón de Mis datos y de Forma de pago: tras guardar dice "Guardado ✓"
// 2 segundos (lo que oye el lector es el aviso "Guardamos..."). Quien lo usa
// llama a hecho() al guardar y a olvidar() si se vuelve a tocar algo. Sin el
// fundido de Motion: el rótulo cambia en el acto.
const GUARDADO_MS = 2000;

// Va sobre el mismo <button> (button[app-boton-guardar]): el CSS de React
// lo busca como hijo directo del pie (.cuenta-pie > .button, a todo lo
// ancho). Con una caja alrededor no casaba, el botón quedaba angosto y
// "Volver a mis datos" se partía a su lado (axe, paso 9).
@Component({
  selector: 'button[app-boton-guardar]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'button button-yellow cuenta-guardar',
    type: 'button',
    '[class.is-guardado]': 'guardado()',
    '[attr.aria-disabled]': 'ocupado()',
    '(click)': 'pulsar.emit()',
  },
  template: `<span class="cuenta-guardar-rotulo">{{ guardado() ? 'Guardado ✓' : 'Guardar los cambios' }}</span>`,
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
