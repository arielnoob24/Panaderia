import { ChangeDetectionStrategy, Component, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

// ---- Un campo de la cuenta ---------------------------------------------------------
// Como frontend/src/cuenta/CampoCuenta.jsx: etiqueta, entrada y su error
// debajo. El error está siempre en el DOM (aria-describedby apunta a él) y
// se ve solo cuando hay algo que decir; la entrada lleva aria-invalid.
// Cuándo sale lo decide quien lo usa (al dejar el campo o al enviar): por
// eso el texto llega en "error" y no se saca aquí del control.
//
// El valor va en un FormControl del formulario reactivo de la vista. Las
// contraseñas llevan "Mostrar" dentro del campo; lo que va dentro del
// <app-campo-cuenta> (la lista de requisitos) sale debajo de la entrada.
@Component({
  selector: 'app-campo-cuenta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  // El id va en la entrada (cuenta-<id>), no en el <app-campo-cuenta>.
  host: { class: 'cuenta-campo', '[attr.id]': 'null' },
  template: `
    <label [for]="idCampo()">
      {{ etiqueta() }}
      @if (opcional()) { <span class="cuenta-campo-opcional">(opcional)</span> }
    </label>
    <div [class.cuenta-conprefijo]="!!prefijo()" [class.cuenta-conclave]="clave()" [class.cuenta-sola]="!prefijo() && !clave()">
      @if (prefijo()) { <span class="cuenta-prefijo">{{ prefijo() }}</span> }
      <input #entrada [id]="idCampo()" [formControl]="control()" [type]="clave() ? (ver() ? 'text' : 'password') : tipo()"
             [attr.autocomplete]="autocompletar() || null" [attr.maxlength]="largo() || null" [attr.placeholder]="ayuda() || null"
             [attr.inputmode]="teclado() || null" [attr.aria-describedby]="describe() ? describe() + ' ' + idError() : idError()"
             [attr.aria-invalid]="!!error()" [class.is-mal]="!!error()" (blur)="dejar.emit()" />
      @if (clave()) {
        <button class="ver-clave" type="button" [attr.aria-controls]="idCampo()"
                [attr.aria-label]="ver() ? 'Ocultar la contraseña' : 'Mostrar la contraseña'" (click)="ver.set(!ver())">
          {{ ver() ? 'Ocultar' : 'Mostrar' }}
        </button>
      }
    </div>
    <ng-content />
    <p class="cuenta-campo-error" [id]="idError()" [hidden]="!error()">
      @if (error()) { <span class="texto-suave">{{ error() }}</span> }
    </p>
  `,
  // La caja sin prefijo ni "Mostrar" no existe en React: no ocupa sitio.
  styles: `.cuenta-sola { display: contents; }`,
})
export class CampoCuenta {
  readonly id = input.required<string>();
  readonly etiqueta = input.required<string>();
  readonly control = input.required<FormControl<string>>();
  readonly error = input('');
  readonly tipo = input('text');
  readonly autocompletar = input('');
  readonly largo = input(0);
  readonly ayuda = input('');
  readonly teclado = input('');
  readonly prefijo = input('');
  readonly clave = input(false);
  readonly opcional = input(false);
  readonly describe = input('');
  readonly dejar = output<void>();

  protected readonly ver = signal(false);
  private readonly entrada = viewChild.required<ElementRef<HTMLInputElement>>('entrada');

  protected idCampo(): string { return `cuenta-${this.id()}`; }
  protected idError(): string { return `cuenta-${this.id()}-error`; }

  get elemento(): HTMLInputElement { return this.entrada().nativeElement; }
  enfocar(): void { this.elemento.focus(); }
}
