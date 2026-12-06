import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, ViewEncapsulation, effect, inject, input, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { VistaService } from '../../../core/vista.service';
import { SIN_CABECERA, sitioDeAntes } from '../../../core/cuenta/donde-venia';

// ---- El marco de cada vista de la cuenta ------------------------------------------
// Como frontend/src/cuenta/MarcoCuenta.jsx: el título de la pestaña, arriba
// del todo y el foco en su h1 al llegar (VistaService). El título va sobre
// el fondo claro con un filete ámbar, y el formulario es una hoja de papel.
// Las vistas sin cabecera (las de "Tu cuenta") llevan arriba un "Volver" a
// lo que se veía antes.
//
// Trae el CSS de todas las vistas de la cuenta, sin encapsular: las clases
// son las mismas del sitio React.
@Component({
  selector: 'app-marco-cuenta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [RouterLink],
  styleUrl: './cuenta.css',
  host: { '[class]': 'clases()' },
  template: `
    <section class="cuenta-vista-caja container" aria-labelledby="cuenta-vista-titulo">
      <div class="cuenta-vista-banda">
        @if (sinCabecera) {
          <a class="cuenta-volver-sitio" [routerLink]="volverA" [state]="{ entrar: true }">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7" /></svg>
            Volver
          </a>
        }
        <h1 #h1 id="cuenta-vista-titulo" class="cuenta-vista-titulo" tabindex="-1">{{ titulo() }}</h1>
      </div>
      <ng-content />
    </section>
  `,
})
export class MarcoCuenta implements AfterViewInit {
  readonly paso = input.required<string>();
  readonly titulo = input.required<string>();
  // El título de la pestaña, si no es el mismo del h1.
  readonly pestana = input('');

  private readonly vista = inject(VistaService);
  private readonly router = inject(Router);
  private readonly h1 = viewChild.required<ElementRef<HTMLElement>>('h1');

  protected readonly sinCabecera = SIN_CABECERA.has(this.router.url.split(/[?#]/)[0]);
  protected readonly volverA = sitioDeAntes();
  private dentro = false;

  constructor() {
    // Si el título de la pestaña cambia después de llegar (las pestañas del
    // panel), se cambia sin mover el foco.
    effect(() => {
      const texto = this.pestana() || this.titulo();
      if (this.dentro) this.vista.ponerTitulo(`${texto} | El Tradicional`);
    });
  }

  protected clases(): string {
    return `vista cuenta-vista cuenta-vista-${this.paso()}${this.sinCabecera ? ' cuenta-sin-barra' : ''}`;
  }

  ngAfterViewInit(): void {
    this.vista.entrar(`${this.pestana() || this.titulo()} | El Tradicional`, this.h1().nativeElement);
    this.dentro = true;
  }
}
