import { ChangeDetectionStrategy, Component, input } from '@angular/core';

// Los dibujos de línea del sitio (frontend/src/comun/iconos.jsx), con el
// mismo trazo. Son decorativos (aria-hidden): el texto de al lado ya dice
// qué son. "clase" deja que cada sitio los mida con su CSS (por defecto .ico).
export type NombreIcono = 'hogaza' | 'pastelito' | 'botella' | 'trigo' | 'pin' | 'cesta' | 'basurero' | 'persona';

// El icono de cada categoría (la cinta del inicio y "Filtrar por"). Una
// categoría sin dibujo sale con la hogaza: mejor que sin nada.
const ICONOS_CATEGORIA: Record<string, NombreIcono> = { panes: 'hogaza', dulces: 'pastelito', 'bebidas-frias': 'botella' };
export const iconoDeCategoria = (id: string): NombreIcono => ICONOS_CATEGORIA[id] ?? 'hogaza';

@Component({
  selector: 'app-icono',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // display: contents: el <app-icono> no ocupa caja, solo cuenta el <svg>.
  styles: `:host { display: contents; }`,
  template: `
    <svg [attr.class]="clase()" viewBox="0 0 24 24" fill="none" stroke="currentColor" [attr.stroke-width]="grosor()"
         stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      @switch (nombre()) {
        @case ('hogaza') {
          <path d="M2.5 15c0-5 4.3-8.5 9.5-8.5s9.5 3.5 9.5 8.5c0 1.7-1.3 3-3 3h-13c-1.7 0-3-1.3-3-3z" />
          <path d="M7 10.5l2.5 3M11 9.5l2.5 3.5M15 9.5l2.5 3.5" />
        }
        @case ('pastelito') {
          <path d="M6.2 12.4h11.6l-1.3 7.6a1.6 1.6 0 0 1-1.6 1.3H9.1A1.6 1.6 0 0 1 7.5 20z" />
          <path d="M10.2 13.2l.4 7.4M13.8 13.2l-.4 7.4" />
          <path d="M5.2 12.4c-.3-2.5 1.2-4.2 3.3-4.5C8.8 6 10.1 5 12 5s3.2 1 3.5 2.9c2.1.3 3.6 2 3.3 4.5z" />
          <circle cx="12" cy="3" r="1.1" />
        }
        @case ('botella') {
          <path d="M10 2h4v3l1.5 3v12a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2V8L10 5z" />
          <path d="M8.5 12h7" />
        }
        @case ('trigo') {
          <path d="M12 22V8" />
          <path d="M12 12c-3 0-4.5-2-4.5-4 2.5 0 4.5 1.5 4.5 4zM12 12c3 0 4.5-2 4.5-4-2.5 0-4.5 1.5-4.5 4zM12 17c-3 0-4.5-2-4.5-4 2.5 0 4.5 1.5 4.5 4zM12 17c3 0 4.5-2 4.5-4-2.5 0-4.5 1.5-4.5 4zM12 8c-1-1-1-3 0-5 1 2 1 4 0 5z" />
        }
        @case ('pin') {
          <path d="M12 21.4c0 0 6.8-5.6 6.8-11A6.8 6.8 0 0 0 5.2 10.4c0 5.4 6.8 11 6.8 11Z" />
          <circle cx="12" cy="10.2" r="2.5" />
        }
        @case ('cesta') {
          <path d="M4 11h16l-1.5 9h-13z" />
          <path d="M7 11c0-4 2.2-7 5-7s5 3 5 7" />
          <path d="M4 11h16M9 14v3M12 14v3M15 14v3" />
        }
        <!-- Los dos de la canasta (frontend/src/pedido/iconosPedido.jsx). -->
        @case ('basurero') {
          <path d="M4.8 7.1h14.4" />
          <path d="M9.7 7.1V5.3a1.4 1.4 0 0 1 1.4-1.4h1.8a1.4 1.4 0 0 1 1.4 1.4v1.8" />
          <path d="M6.5 7.1l.8 11.3a2 2 0 0 0 2 1.9h5.4a2 2 0 0 0 2-1.9l.8-11.3" />
          <path d="M10.3 10.8v5.8" /><path d="M13.7 10.8v5.8" />
        }
        @case ('persona') {
          <circle cx="12" cy="8.2" r="3.6" /><path d="M5.2 20.2a6.8 6.8 0 0 1 13.6 0" />
        }
      }
    </svg>
  `,
})
export class Icono {
  readonly nombre = input.required<NombreIcono>();
  readonly clase = input('ico');
  readonly grosor = input('1.6');
}
