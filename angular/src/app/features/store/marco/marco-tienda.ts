import { ChangeDetectionStrategy, Component, ElementRef, viewChild } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Cabecera } from '../../../shared/cabecera/cabecera';

// ---- El marco de la tienda -------------------------------------------
// Lo que comparten todas las páginas de la tienda: "Saltar al contenido",
// la cabecera y el <main> donde entra cada página. Sin pie de página, como
// el sitio React (se quitó el 22 de octubre de 2026). El panel (/admin) no
// usa este marco.
@Component({
  selector: 'app-marco-tienda',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, Cabecera],
  template: `
    <a class="skip-link" href="#contenido" (click)="saltarAlContenido($event)">Saltar al contenido</a>
    <app-cabecera />
    <main #contenido id="contenido" tabindex="-1">
      <router-outlet />
    </main>
  `,
  styles: `main:focus { outline: none; }`,
})
export class MarcoTienda {
  private readonly contenido = viewChild.required<ElementRef<HTMLElement>>('contenido');

  // El foco va al <main> sin cambiar la dirección (WCAG 2.4.1).
  protected saltarAlContenido(evento: Event): void {
    evento.preventDefault();
    this.contenido().nativeElement.focus();
  }
}
