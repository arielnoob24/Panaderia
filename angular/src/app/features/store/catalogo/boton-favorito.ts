import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { FavoritosService } from '../../../core/cuenta/favoritos.service';
import { Icono } from '../../../shared/icono/icono';

// ---- El corazón de la ficha ---------------------------------------------------------
// Como frontend/src/catalogo/BotonFavorito.jsx: guarda o quita el producto de
// los favoritos. Es un botón de alternar (aria-pressed). Sin sesión no
// guarda: abre la hoja que pide iniciar sesión.
@Component({
  selector: 'app-boton-favorito',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icono],
  styles: `:host { display: contents; }`,
  template: `
    <button class="boton-favorito" [class.is-activo]="es()" type="button" [attr.aria-pressed]="es()"
            [attr.aria-label]="'Favorito: ' + nombre()" [attr.data-tip]="es() ? 'Quitar de favoritos' : 'Guardar en favoritos'"
            (click)="favoritos.alternar(nombre(), $any($event.currentTarget))">
      <app-icono nombre="corazon" clase="ico-corazon" />
    </button>
  `,
})
export class BotonFavorito {
  readonly nombre = input.required<string>();
  protected readonly favoritos = inject(FavoritosService);
  protected readonly es = computed(() => this.favoritos.lista().includes(this.nombre()));
}
