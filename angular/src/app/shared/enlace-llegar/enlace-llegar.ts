import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icono, NombreIcono } from '../icono/icono';
import { TextoOla } from '../texto-ola/texto-ola';

// ---- El enlace con su icono y la ola -------------------------------------------------
// Como frontend/src/comun/EnlaceLlegar.jsx: "Conoce nuestro local" de
// /nosotros, "Ver en el mapa" y WhatsApp de /contacto. Un enlace y no un
// botón, con su icono y las letras que saltan con el puntero (TextoOla).
//   - Sin href va a /contacto como desde el menú (state entrar).
//   - Con href sale del sitio: abre en otra pestaña y el lector lo oye.
// "prefijo" va delante en el nombre y no se ve ("WhatsApp: "): el número
// solo no dice adónde lleva. Sus reglas (.enlace-llegar) están en los CSS
// de las vistas, como en React.
@Component({
  selector: 'app-enlace-llegar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icono, TextoOla],
  styles: `:host { display: contents; }`,
  template: `
    @if (href()) {
      <a [class]="'enlace-llegar ' + clase()" [href]="href()" target="_blank" rel="noopener">
        <app-icono [nombre]="icono()" [grosor]="grosor()" />
        @if (prefijo()) { <span class="sr-only">{{ prefijo() }}</span> }
        <app-texto-ola [texto]="texto()" />
        <span class="sr-only"> (abre en una pestaña nueva)</span>
      </a>
    } @else {
      <a [class]="'enlace-llegar ' + clase()" routerLink="/contacto" [state]="{ entrar: true }">
        <app-icono [nombre]="icono()" [grosor]="grosor()" />
        <app-texto-ola [texto]="texto()" />
      </a>
    }
  `,
})
export class EnlaceLlegar {
  readonly texto = input.required<string>();
  readonly clase = input('');
  readonly href = input('');
  readonly prefijo = input('');
  readonly icono = input<NombreIcono>('pin');
  readonly grosor = input('1.8');
}
