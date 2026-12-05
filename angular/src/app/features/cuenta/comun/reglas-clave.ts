import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { REGLAS } from '../../../core/cuenta/reglas-cuenta';

// ---- Los requisitos de la contraseña, mientras se escribe -----------------------
// Como la lista de CrearCuenta.jsx y Recuperar.jsx: cada requisito dice al
// lector si ya se cumple (", cumplido" o ", falta"); el círculo con el ✓ es
// solo dibujo (MarcaRegla.jsx, sin el rebote de Motion).
@Component({
  selector: 'app-reglas-clave',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `:host { display: contents; }`,
  template: `
    <ul class="cuenta-reglas" [id]="id()">
      @for (r of reglas; track r.id) {
        <li [attr.data-regla]="r.id" [class.is-hecha]="r.cumple(clave())">
          <span class="cuenta-regla-marca" aria-hidden="true">
            @if (r.cumple(clave())) { <span class="cuenta-regla-visto">✓</span> }
          </span>
          {{ r.texto }}
          <span class="sr-only cuenta-regla-estado">{{ r.cumple(clave()) ? ', cumplido' : ', falta' }}</span>
        </li>
      }
    </ul>
  `,
})
export class ReglasClave {
  readonly id = input.required<string>();
  readonly clave = input('');
  protected readonly reglas = REGLAS;
}
