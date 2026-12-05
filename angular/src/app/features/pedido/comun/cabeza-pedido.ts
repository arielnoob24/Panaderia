import { AfterViewInit, ChangeDetectionStrategy, Component, DestroyRef, ElementRef, ViewEncapsulation, inject, input, viewChild } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { CanastaService } from '../../store/canasta/canasta.service';

// ---- La cabeza de /confirmar y /comprobante --------------------------------------
// Como CabezaPedido.jsx y useVistaPedido.js de React: "Volver a la tienda",
// la barra de pasos corta (confirmar y pagar es el 1, el pedido hecho el 2)
// y el título, que es el h1.
//
// Al entrar: body.is-checkout (el CSS aparta el botón flotante de la
// canasta), el título de la pestaña, arriba de golpe y el foco en el h1.
// Estas vistas lo mueven también al abrir la página. Al salir con "Volver a
// la tienda" o "Listo, cerrar": a la portada, y el foco al botón de la canasta.
//
// Trae el CSS de las dos vistas, sin encapsular.
const PASOS = ['Confirmar y pagar', 'Pedido listo'];

@Component({
  selector: 'app-cabeza-pedido',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  styleUrl: './pedido.css',
  host: { class: 'checkout-cabeza' },
  template: `
    <button class="checkout-volver" type="button" (click)="salir()">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14.5 5.5 8 12l6.5 6.5" /></svg>Volver a la tienda
    </button>
    <ol class="checkout-pasos" aria-label="Pasos del pedido">
      @for (nombre of pasos; track nombre; let i = $index) {
        <li [class.is-hecho]="i + 1 < paso()" [class.is-actual]="i + 1 === paso()" [attr.aria-current]="i + 1 === paso() ? 'step' : null">
          <span class="checkout-paso-num" aria-hidden="true">{{ i + 1 < paso() ? '✓' : i + 1 }}</span>
          <span>{{ nombre }}<span class="sr-only">{{ i + 1 < paso() ? ' (hecho)' : i + 1 === paso() ? ' (paso actual)' : '' }}</span></span>
        </li>
      }
    </ol>
    <h1 #h1 class="checkout-titulo" tabindex="-1">{{ titulo() }}</h1>
  `,
})
export class CabezaPedido implements AfterViewInit {
  readonly titulo = input.required<string>();
  readonly paso = input(1);
  protected readonly pasos = PASOS;

  private readonly router = inject(Router);
  private readonly canasta = inject(CanastaService);
  private readonly pestana = inject(Title);
  private readonly h1 = viewChild.required<ElementRef<HTMLElement>>('h1');
  private saliendo = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      document.body.classList.remove('is-checkout');
      // Ya sin is-checkout el botón vuelve a verse, y se le puede dar el foco.
      if (this.saliendo) requestAnimationFrame(() => this.canasta.boton?.focus());
    });
  }

  ngAfterViewInit(): void {
    document.body.classList.add('is-checkout');
    this.pestana.setTitle(`${this.titulo()} | El Tradicional`);
    window.scrollTo({ top: 0, behavior: 'instant' });
    this.enfocar();
  }

  enfocar(): void { this.h1().nativeElement.focus({ preventScroll: true }); }

  salir(): void {
    this.saliendo = true;
    void this.router.navigateByUrl('/');
  }
}
