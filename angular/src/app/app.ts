import { ChangeDetectionStrategy, Component, DOCUMENT, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { vigilarPuntero } from './core/puntero';
import { Globo } from './shared/globo/globo';

// La raíz: el router y el globo de ayuda (uno para toda la página). La tienda trae su marco con la cabecera
// (features/store/marco) y el panel el suyo (features/admin).
@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, Globo],
  template: `<router-outlet /><app-globo />`,
})
export class App {
  constructor() {
    // Los efectos al pasar el ratón, solo con ratón o lápiz (core/puntero.ts).
    vigilarPuntero(inject(DOCUMENT));
  }
}
