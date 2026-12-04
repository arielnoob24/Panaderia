import { ChangeDetectionStrategy, Component } from '@angular/core';

// Lugar de la portada. Su contenido se migra del sitio React en el paso 4.
@Component({
  selector: 'app-inicio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>El Tradicional</h1>`,
})
export class Inicio {}
