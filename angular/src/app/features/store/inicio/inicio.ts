import { ChangeDetectionStrategy, Component } from '@angular/core';

// Lugar de la portada. Su contenido se migra del sitio React en el paso 4.
@Component({
  selector: 'app-inicio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1 class="container">El Tradicional</h1>`,
  // Debajo de la cabecera fija, hasta que llegue la portada de verdad.
  styles: `:host { display: block; padding-top: 110px; }`,
})
export class Inicio {}
