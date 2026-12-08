import { ChangeDetectionStrategy, Component, ElementRef, input, output, viewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

// ---- Un campo de la tarjeta o de la factura ---------------------------------------
// Como frontend/src/pedido/CampoPago.jsx: etiqueta, entrada y su error debajo
// (siempre en el DOM, unido con aria-describedby; se ve solo cuando hay algo
// que decir). Cuándo sale lo decide quien lo usa. El valor va en un
// FormControl del formulario reactivo de la vista; (cambio) avisa de cada
// tecla por si hay que darle forma (los espacios del número de la tarjeta).
@Component({
  selector: 'app-campo-pago',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  // El id es de la entrada, no del <app-campo-pago>: sin esto quedaban dos
  // elementos con el mismo id y el foco iba a la caja.
  host: { class: 'pago-campo', '[attr.id]': 'null' },
  template: `
    <label [for]="id()">{{ etiqueta() }}</label>
    <input #entrada [id]="id()" type="text" autocomplete="off" [attr.inputmode]="teclado() || null" [attr.maxlength]="largo()"
           [attr.placeholder]="ayuda()" [attr.aria-describedby]="id() + '-error'" [attr.aria-invalid]="!!error()"
           [class.is-mal]="marcarMal() && !!error()" [formControl]="control()" (input)="cambio.emit($any($event.target))" (blur)="dejar.emit()" />
    <ng-content />
    <p class="pago-campo-error" [id]="id() + '-error'" [hidden]="!error()">{{ error() }}</p>
  `,
  styles: `:host { display: block; }`,
})
export class CampoPago {
  readonly id = input.required<string>();
  readonly etiqueta = input.required<string>();
  readonly control = input.required<FormControl<string>>();
  readonly error = input<string | undefined>('');
  readonly ayuda = input('');
  readonly largo = input(80);
  readonly teclado = input('');
  readonly marcarMal = input(false);
  readonly cambio = output<HTMLInputElement>();
  readonly dejar = output<void>();
  private readonly entrada = viewChild.required<ElementRef<HTMLInputElement>>('entrada');

  get elemento(): HTMLInputElement { return this.entrada().nativeElement; }
}
