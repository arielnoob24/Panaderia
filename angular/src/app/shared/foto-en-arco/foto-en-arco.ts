import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';

// Cada sello necesita un id propio para su aro (el textPath apunta a él).
let siguienteSello = 0;

// ---- La foto en arco con su pie y su sello ---------------------------------
// Como frontend/src/comun/FotoEnArco.jsx y Sello.jsx: el arco con el marco
// fino, el pie en cursiva debajo y el sello de tinta encima. Mientras la
// foto llega, el arco lleva is-loading; al llegar se descubre de abajo
// arriba (styles.css). Si no llega, el hueco dice "Imagen no
// disponible" (image-unavailable, en styles.css).
@Component({
  selector: 'app-foto-en-arco',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Sus reglas (.arco, .sello) están en src/styles.css. El
  // <app-foto-en-arco> es la caja de la foto (en React era un <div>).
  styles: `:host { display: block; }`,
  host: { '[class]': "'foto-arco ' + clase()" },
  template: `
    <figure>
      <div class="arco" [class]="arcoClase()" [class.is-loading]="estado() === 'cargando'" [class.image-unavailable]="estado() === 'fallo'">
        <img [src]="src()" [attr.srcset]="srcset()" [alt]="alt()" [width]="ancho()" [height]="alto()"
             fetchpriority="high" [class.is-loaded]="estado() === 'lista'" [hidden]="estado() === 'fallo'"
             (load)="estado.set('lista')" (error)="estado.set('fallo')" />
      </div>
      <figcaption>{{ pie() }}</figcaption>
    </figure>
    <!-- El sello es dibujo: lo que dice ya lo dicen el titular y la foto. -->
    <div class="sello" [class]="selloClase()" aria-hidden="true">
      <svg viewBox="0 0 150 150" focusable="false">
        <defs><path [attr.id]="aro" d="M75,75 m-56,0 a56,56 0 1,1 112,0 a56,56 0 1,1 -112,0" /></defs>
        <circle cx="75" cy="75" r="72" fill="none" stroke="currentColor" stroke-width="1.5" />
        <circle cx="75" cy="75" r="40" fill="none" stroke="currentColor" stroke-width="1" />
        <text class="sello-aro"><textPath [attr.href]="'#' + aro">{{ sello() }}</textPath></text>
        <text class="sello-centro" x="75" y="84" text-anchor="middle">✦</text>
      </svg>
    </div>
  `,
})
export class FotoEnArco {
  readonly clase = input('');
  readonly arcoClase = input('');
  readonly selloClase = input('');
  readonly pie = input.required<string>();
  readonly sello = input.required<string>();
  readonly src = input.required<string>();
  readonly srcset = input<string>();
  readonly alt = input.required<string>();
  readonly ancho = input.required<number>();
  readonly alto = input.required<number>();

  protected readonly estado = signal<'cargando' | 'lista' | 'fallo'>('cargando');
  protected readonly aro = `sello-aro-${++siguienteSello}`;
}
