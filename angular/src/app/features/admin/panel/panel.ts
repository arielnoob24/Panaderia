import { ChangeDetectionStrategy, Component } from '@angular/core';

// Lugar del panel. Sus secciones se migran del sitio React en el paso 7.
@Component({
  selector: 'app-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>Panel</h1>`,
})
export class Panel {}
