import { ChangeDetectionStrategy, Component, ElementRef, inject, viewChild } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AvisosService } from '../../../core/avisos.service';
import { Cabecera } from '../../../shared/cabecera/cabecera';

// ---- El marco de la tienda -------------------------------------------
// Lo que comparten todas las páginas de la tienda: "Saltar al contenido",
// la cabecera, el <main> donde entra cada página y los avisos. Sin pie,
// como el sitio React (se quitó el 22 de octubre de 2026). El panel
// (/admin) no usa este marco.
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
    <!-- Los avisos para el lector de pantalla (core/avisos.service.ts). Cada
         aviso se pinta de nuevo (track por su número), así se lee aunque
         repita el texto. -->
    <p class="sr-only" role="status" aria-live="polite">
      @for (a of [avisos.aviso()]; track a.vez) { {{ a.texto }} }
    </p>
  `,
  styles: `main:focus { outline: none; }`,
})
export class MarcoTienda {
  protected readonly avisos = inject(AvisosService);
  private readonly contenido = viewChild.required<ElementRef<HTMLElement>>('contenido');

  // El foco va al <main> sin cambiar la dirección (WCAG 2.4.1).
  protected saltarAlContenido(evento: Event): void {
    evento.preventDefault();
    this.contenido().nativeElement.focus();
  }
}
