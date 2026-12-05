import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

// ---- Las letras que saltan una tras otra (la "ola") ---------------------
// Como frontend/src/comun/TextoOla.jsx: cada letra va en su span con su
// turno (--i) y el CSS las hace saltar con el puntero encima. El lector de
// pantalla no oye letras sueltas: las letras van aria-hidden y el texto
// entero, escondido a la vista (sr-only), es el que da nombre al enlace.
// La plantilla va en una línea: un espacio entre los span se vería.
@Component({
  selector: 'app-texto-ola',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `:host { display: contents; }`,
  template: `<span class="letras" aria-hidden="true">@for (letra of letras(); track $index) {<span [class.ola-espacio]="letra === ' '" [style.--i]="$index">{{ letra }}</span>}</span><span class="sr-only">{{ texto() }}</span>`,
})
export class TextoOla {
  readonly texto = input.required<string>();
  protected readonly letras = computed(() => [...this.texto()]);
}
