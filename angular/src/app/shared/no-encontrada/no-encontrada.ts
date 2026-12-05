import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

// La ruta comodín (404), dentro del marco de la tienda. El sitio React no
// tiene 404 (manda al inicio); Angular la pide el plan (sección 4).
@Component({
  selector: 'app-no-encontrada',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section class="container no-encontrada">
      <h1>No encontramos esta página</h1>
      <p>Puede que el enlace esté mal escrito o que la página ya no exista.</p>
      <p><a routerLink="/">Volver al inicio</a></p>
    </section>
  `,
  styleUrl: './no-encontrada.css',
})
export class NoEncontrada {}
