import { ChangeDetectionStrategy, Component, ElementRef, inject, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AvisosService } from '../../../core/avisos.service';
import { SIN_CABECERA, recordarSitio } from '../../../core/cuenta/donde-venia';
import { Cabecera } from '../../../shared/cabecera/cabecera';
import { BotonCanasta } from '../canasta/boton-canasta/boton-canasta';
import { BarraDeshacer } from '../canasta/panel/barra-deshacer';
import { Canasta } from '../canasta/panel/canasta';
import { FichaCuenta } from './ficha-cuenta';
import { PideCuentaFavoritos } from './pide-cuenta-favoritos';

// ---- El marco de la tienda -------------------------------------------
// Lo que comparten todas las páginas de la tienda: "Saltar al contenido",
// la cabecera, el <main> donde entra cada página, la canasta y los avisos. Sin pie,
// como el sitio React (se quitó el 22 de octubre de 2026).
// Las vistas de "Tu cuenta" (Mis datos, Mis pedidos...) van sin cabecera,
// con un "Volver" a lo de antes (core/cuenta/donde-venia.ts).
@Component({
  selector: 'app-marco-tienda',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, Cabecera, FichaCuenta, BotonCanasta, Canasta, BarraDeshacer, PideCuentaFavoritos],
  template: `
    <a class="skip-link" href="#contenido" (click)="saltarAlContenido($event)">Saltar al contenido</a>
    <!-- Como en React: la cuenta primero, luego la canasta y el menú. En el
         teléfono el CSS deja la canasta flotando abajo. -->
    @if (!sinCabecera()) {
      <app-cabecera #cabecera>
        <app-ficha-cuenta (alAbrir)="cabecera.cerrarMenu()" />
        <a app-boton-canasta></a>
      </app-cabecera>
    }
    <main #contenido id="contenido" tabindex="-1">
      <router-outlet />
    </main>
    <!-- El panel de la canasta, la barra de deshacer y la hoja de favoritos
         van fuera del <main>, que queda inert detrás de ellos. -->
    <app-canasta />
    <app-barra-deshacer />
    <app-pide-cuenta-favoritos />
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
  private readonly router = inject(Router);
  private readonly contenido = viewChild.required<ElementRef<HTMLElement>>('contenido');

  // La dirección de cada página: se recuerda la última de fuera de la cuenta
  // (para el "Volver") y se mira si lleva cabecera.
  private readonly ruta = toSignal(
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map((e) => (e as NavigationEnd).urlAfterRedirects)),
    { initialValue: this.router.url },
  );
  protected readonly sinCabecera = () => SIN_CABECERA.has(this.ruta().split(/[?#]/)[0]);

  constructor() {
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd))
      .subscribe((e) => recordarSitio((e as NavigationEnd).urlAfterRedirects));
  }

  // El foco va al <main> sin cambiar la dirección (WCAG 2.4.1).
  protected saltarAlContenido(evento: Event): void {
    evento.preventDefault();
    this.contenido().nativeElement.focus();
  }
}
