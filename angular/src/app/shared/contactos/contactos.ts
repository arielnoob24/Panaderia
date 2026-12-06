import { ChangeDetectionStrategy, Component } from '@angular/core';
import { EnlaceLlegar } from '../enlace-llegar/enlace-llegar';

// El número es de ejemplo, el mismo que el sitio React.
const WHATSAPP = 'https://wa.me/593990000000?text=Hola%2C%20quiero%20hacer%20una%20consulta%20sobre%20El%20Tradicional.';

// ---- Cómo escribirnos ---------------------------------------------------------------
// Como frontend/src/comun/Contactos.jsx: el rótulo encima y el enlace con la
// ola debajo. "WhatsApp: " va delante en el nombre del enlace (sr-only).
@Component({
  selector: 'app-contactos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EnlaceLlegar],
  styles: `:host { display: contents; }`,
  template: `
    <div class="contacto">
      <span class="rotulo contacto-tipo">WhatsApp</span>
      <app-enlace-llegar clase="contacto-valor" [href]="whatsapp" prefijo="WhatsApp: " icono="whatsapp" grosor="1.6" texto="+593 99 000 0000" />
    </div>
  `,
})
export class Contactos {
  protected readonly whatsapp = WHATSAPP;
}
