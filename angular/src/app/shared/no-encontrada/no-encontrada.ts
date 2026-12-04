import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

// La ruta comodín (404). El texto y el estilo se ajustan al sitio en el paso 3.
@Component({
  selector: 'app-no-encontrada',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <h1>No encontramos esta página</h1>
    <p><a routerLink="/">Volver al inicio</a></p>
  `,
})
export class NoEncontrada {}
