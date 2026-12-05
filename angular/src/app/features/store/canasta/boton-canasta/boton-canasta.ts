import {
  ChangeDetectionStrategy, Component, ElementRef, ViewEncapsulation, afterRenderEffect, inject, viewChild,
} from '@angular/core';
import { productos } from '../../../../core/pedido/pedido';
import { PedidoService } from '../../../../core/pedido/pedido.service';
import { Icono } from '../../../../shared/icono/icono';
import { CanastaService } from '../canasta.service';
import { movimientoReducido } from '../golpes';

// ---- El botón de la canasta, con su contador ---------------------------------
// Como frontend/src/pedido/BotonCanasta.jsx: un <a role="button"> con las
// clases floating-whatsapp e is-canasta, que el CSS deja en la cabecera en
// la computadora y flotando abajo en el teléfono. Va en .nav-acciones,
// delante del menú.
//
// Al cambiar, el número entra desde abajo si se añadió y desde arriba si se
// quitó. (React lo hace con Motion y además se ve salir el viejo; aquí solo
// entra el nuevo.)
@Component({
  selector: 'a[app-boton-canasta]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [Icono],
  styleUrl: './boton-canasta.css',
  host: {
    class: 'floating-whatsapp is-canasta',
    role: 'button',
    tabindex: '0',
    'data-tip': 'Tu canasta',
    '[attr.aria-label]': "n() ? 'Ver la canasta, ' + productos(n()) : 'Ver la canasta, vacía'",
    '(click)': 'canasta.abrir()',
    '(keydown)': 'alTeclear($event)',
  },
  template: `
    <app-icono nombre="cesta" clase="canasta-icono" />
    <span class="canasta-cuenta" [hidden]="n() === 0"><span #numero class="canasta-cuenta-numero">{{ n() }}</span></span>
  `,
})
export class BotonCanasta {
  protected readonly canasta = inject(CanastaService);
  protected readonly n = inject(PedidoService).unidades;
  protected readonly productos = productos;
  private readonly numero = viewChild.required<ElementRef<HTMLElement>>('numero');

  constructor() {
    // El botón se apunta: la canasta le devuelve el foco y lo hace brincar.
    this.canasta.boton = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    let antes = this.n();
    afterRenderEffect(() => {
      const n = this.n();
      if (n !== antes && antes && n && !movimientoReducido()) {
        this.numero().nativeElement.animate?.([
          { opacity: 0, transform: `translateY(${n > antes ? 12 : -12}px)` },
          { opacity: 1, transform: 'none' },
        ], { duration: 260, easing: 'cubic-bezier(0.34, 1.24, 0.64, 1)' });
      }
      antes = n;
    });
  }

  // Es un enlace con role="button": Enter y Espacio lo abren, como a un botón.
  protected alTeclear(e: KeyboardEvent): void {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    this.canasta.abrir();
  }
}
