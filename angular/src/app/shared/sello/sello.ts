import { ChangeDetectionStrategy, Component, input } from '@angular/core';

// Cada sello necesita un id propio para su aro (el textPath apunta a él):
// con dos sellos a la vez, un id fijo se repetiría.
let siguienteSello = 0;

// ---- El sello de tinta ---------------------------------------------------------------
// Como frontend/src/comun/Sello.jsx: el texto da la vuelta al aro. Es dibujo
// (lo que dice ya lo dicen el titular y la foto), así que va aria-hidden. Sus
// reglas (.sello) están en src/styles.css; dónde cae lo dice cada vista.
@Component({
  selector: 'app-sello',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `:host { display: contents; }`,
  template: `
    <div [class]="clase() ? 'sello ' + clase() : 'sello'" aria-hidden="true">
      <svg viewBox="0 0 150 150" focusable="false">
        <defs><path [attr.id]="aro" d="M75,75 m-56,0 a56,56 0 1,1 112,0 a56,56 0 1,1 -112,0" /></defs>
        <circle cx="75" cy="75" r="72" fill="none" stroke="currentColor" stroke-width="1.5" />
        <circle cx="75" cy="75" r="40" fill="none" stroke="currentColor" stroke-width="1" />
        <text class="sello-aro"><textPath [attr.href]="'#' + aro">{{ texto() }}</textPath></text>
        <text class="sello-centro" x="75" y="84" text-anchor="middle">✦</text>
      </svg>
    </div>
  `,
})
export class Sello {
  readonly texto = input.required<string>();
  readonly clase = input('');
  protected readonly aro = `sello-aro-${++siguienteSello}`;
}
