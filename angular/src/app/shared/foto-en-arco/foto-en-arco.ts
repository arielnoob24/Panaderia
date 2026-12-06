import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { Sello } from '../sello/sello';

// ---- La foto en arco con su pie y su sello ---------------------------------
// Como frontend/src/comun/FotoEnArco.jsx (el sello es shared/sello): el arco con el marco
// fino, el pie en cursiva debajo y el sello de tinta encima. Mientras la
// foto llega, el arco lleva is-loading; al llegar se descubre de abajo
// arriba (styles.css). Si no llega, el hueco dice "Imagen no
// disponible" (image-unavailable, en styles.css).
@Component({
  selector: 'app-foto-en-arco',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Sello],
  // Sus reglas (.arco, .sello) están en src/styles.css. El
  // <app-foto-en-arco> es la caja de la foto (en React era un <div>).
  styles: `:host { display: block; }`,
  host: { '[class]': "'foto-arco ' + clase()" },
  template: `
    <figure>
      <div class="arco" [class]="arcoClase()" [class.is-loading]="estado() === 'cargando'" [class.image-unavailable]="estado() === 'fallo'">
        <img [src]="src()" [attr.srcset]="srcset()" [attr.sizes]="sizes()" [alt]="alt()" [width]="ancho()" [height]="alto()"
             fetchpriority="high" [class.is-loaded]="estado() === 'lista'" [hidden]="estado() === 'fallo'"
             (load)="estado.set('lista')" (error)="estado.set('fallo')" />
      </div>
      <figcaption>{{ pie() }}</figcaption>
    </figure>
    <app-sello [texto]="sello()" [clase]="selloClase()" />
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
  readonly sizes = input<string>(); // con srcset por ancho (430w, 760w)
  readonly alt = input.required<string>();
  readonly ancho = input.required<number>();
  readonly alto = input.required<number>();

  protected readonly estado = signal<'cargando' | 'lista' | 'fallo'>('cargando');
}
