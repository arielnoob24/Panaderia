import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, input, output, viewChild } from '@angular/core';

// ---- "¿Seguro?" antes de lo que no se deshace -----------------------------------------
// Lo que en React repetía cada sección (entregar o cancelar un pedido,
// aprobar o anular una orden...): un grupo con la pregunta, "Sí" y "No,
// dejarlo". Al aparecer, el foco va al "Sí". Escape o "No" lo dejan como
// estaba y avisan con dejar(true), para que el foco vuelva al botón que lo
// armó; salir del grupo con el Tab lo deja sin mover el foco (dejar(false)).
// Con "espera" se retira solo a los tantos milisegundos. Lo que se le pone
// dentro (un campo, como el motivo de anular) va entre la pregunta y los
// botones, dentro del grupo; si lleva data-primero, el foco va ahí.
@Component({
  selector: 'app-confirma',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'admin-confirma',
    role: 'group',
    '[attr.aria-label]': 'etiqueta()',
    '(keydown.escape)': 'alEscape($event)',
    '(focusout)': 'alSalir($event)',
  },
  template: `
    <p>{{ texto() }}</p>
    <ng-content />
    <button #botonSi type="button" [class]="peligro() ? 'admin-confirmar is-cancelar' : 'admin-confirmar'"
            [attr.aria-disabled]="trabajando() || null" (click)="confirmar.emit()">{{ si() }}</button>
    <button type="button" class="admin-no" (click)="dejar.emit(true)">{{ no() }}</button>
  `,
})
export class Confirma {
  readonly etiqueta = input.required<string>();
  readonly texto = input.required<string>();
  readonly si = input.required<string>();
  readonly no = input('No, dejarlo');
  readonly peligro = input(false);
  readonly trabajando = input(false);
  readonly espera = input(0);
  readonly confirmar = output();
  readonly dejar = output<boolean>();

  private readonly boton = viewChild.required<ElementRef<HTMLElement>>('botonSi');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    afterNextRender(() => {
      const primero = this.host.nativeElement.querySelector<HTMLElement>('[data-primero]');
      (primero ?? this.boton().nativeElement).focus();
      if (this.espera()) {
        const id = setTimeout(() => this.dejar.emit(true), this.espera());
        this.parar = () => clearTimeout(id);
      }
    });
    inject(DestroyRef).onDestroy(() => this.parar());
  }

  private parar = () => undefined as void;

  protected alEscape(e: Event): void {
    e.stopPropagation();
    this.dejar.emit(true);
  }

  // Salir del grupo sin elegir lo deja como estaba.
  protected alSalir(e: FocusEvent): void {
    if (!this.host.nativeElement.contains(e.relatedTarget as Node | null)) this.dejar.emit(false);
  }
}
