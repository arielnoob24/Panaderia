import { ChangeDetectionStrategy, Component, ElementRef, input, output, viewChild } from '@angular/core';

// ---- Un campo de la tarjeta o de la factura ---------------------------------------
// Como frontend/src/pedido/CampoPago.jsx: etiqueta, entrada y su error debajo
// (siempre en el DOM, unido con aria-describedby; se ve solo cuando hay algo
// que decir). Cuándo sale lo decide quien lo usa. El valor lo lleva quien lo
// usa: aquí solo se avisa de lo tecleado con (cambio).
@Component({
  selector: 'app-campo-pago',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'pago-campo' },
  template: `
    <label [for]="id()">{{ etiqueta() }}</label>
    <input #entrada [id]="id()" type="text" autocomplete="off" [attr.inputmode]="teclado() || null" [attr.maxlength]="largo()"
           [attr.placeholder]="ayuda()" [attr.aria-describedby]="id() + '-error'" [attr.aria-invalid]="!!error()"
           [class.is-mal]="marcarMal() && !!error()" [value]="valor()" (input)="cambio.emit($any($event.target))" (blur)="dejar.emit()" />
    <p class="pago-campo-error" [id]="id() + '-error'" [hidden]="!error()">{{ error() }}</p>
  `,
  styles: `:host { display: block; }`,
})
export class CampoPago {
  readonly id = input.required<string>();
  readonly etiqueta = input.required<string>();
  readonly valor = input('');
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
