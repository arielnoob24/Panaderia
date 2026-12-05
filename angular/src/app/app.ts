import { ChangeDetectionStrategy, Component, DOCUMENT, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { vigilarPuntero } from './core/puntero';

// La raíz: solo el router. La tienda trae su marco con la cabecera
// (features/store/marco) y el panel el suyo (features/admin).
@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet],
  template: `<router-outlet />`,
})
export class App {
  constructor() {
    // Los efectos al pasar el ratón, solo con ratón o lápiz (core/puntero.ts).
    vigilarPuntero(inject(DOCUMENT));
  }
}
