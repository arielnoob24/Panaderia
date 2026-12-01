import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

// La raíz: la cabecera y el pie del sitio entran aquí en el paso 3.
@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet],
  template: `<main id="contenido"><router-outlet /></main>`,
})
export class App {}
