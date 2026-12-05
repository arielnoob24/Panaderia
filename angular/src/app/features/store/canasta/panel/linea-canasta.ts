import {
  ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, inject, input, output, viewChild,
} from '@angular/core';
import { dinero } from '../../../../core/catalogo/producto';
import { Linea, consejoTope, enTope } from '../../../../core/pedido/pedido';
import { Icono } from '../../../../shared/icono/icono';
import { BotonLinea, CanastaService } from '../canasta.service';
import { destellar, numeroQueEntra, soltarGolpe } from '../golpes';

// ---- Una línea de la canasta --------------------------------------------------
// Como frontend/src/pedido/LineaCanasta.jsx: la foto, el nombre con la X que
// quita el producto entero, el precio por unidad y abajo la cantidad y lo
// que suma. Con una sola unidad el − es un basurero y la X no sale (harían
// lo mismo). En el tope de cien el + sigue enfocable, con aria-disabled.
// Quitar lo decide la canasta (pregunta antes); aquí solo se avisa.
//
// El "− n +" se mueve igual que el de las fichas (golpes.ts). (En React,
// además, la línea entra y sale deslizándose con Motion; aquí no.)
@Component({
  selector: 'li[app-linea-canasta]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icono],
  host: { class: 'canasta-linea', '[attr.data-id]': 'id()' },
  template: `
    <!-- Sin alt: el nombre va justo al lado. -->
    <span class="canasta-foto">@if (foto()) { <img [src]="foto()" alt="" width="64" height="64" loading="lazy" /> }</span>
    <div class="canasta-info">
      <div class="canasta-fila">
        <h3>{{ linea().nombre }}</h3>
        @if (!ultima()) {
          <button #quitar class="canasta-quitar" type="button" [attr.aria-label]="'Quitar ' + linea().nombre + ' de la canasta'"
                  data-tip="Quitar de la canasta" (click)="quitarTodo.emit('quitar')">×</button>
        }
      </div>
      <p class="canasta-precio">{{ dinero(linea().precio) }} c/u</p>
      <div class="canasta-fila canasta-fila-baja">
        <div #pastilla class="canasta-cantidad">
          <button #menos type="button" data-menos
                  [attr.aria-label]="ultima() ? 'Quitar ' + linea().nombre + ' de la canasta' : 'Quitar uno de ' + linea().nombre"
                  (click)="alMenos()">
            @if (ultima()) { <app-icono nombre="basurero" clase="card-icono" grosor="1.4" /> } @else {−}
          </button>
          <output #numero>{{ linea().cantidad }}</output>
          <button #mas type="button" data-mas [attr.aria-label]="'Añadir uno de ' + linea().nombre"
                  [attr.aria-disabled]="tope() || null" [attr.data-tip]="tope() ? consejoTope : null" (click)="alMas()">+</button>
          <span #golpes class="card-golpes" aria-hidden="true"></span>
        </div>
        <span class="canasta-subtotal">{{ dinero(linea().precio * linea().cantidad) }}</span>
      </div>
    </div>
  `,
})
export class LineaCanasta {
  readonly id = input.required<string>();
  readonly linea = input.required<Linea>();
  readonly foto = input('');
  readonly menos = output<void>();
  readonly mas = output<void>();
  // De qué botón salió la pregunta, para devolverle el foco si se cancela.
  readonly quitarTodo = output<BotonLinea>();

  protected readonly dinero = dinero;
  protected readonly consejoTope = consejoTope;
  private readonly canasta = inject(CanastaService);
  private readonly botonMenos = viewChild<ElementRef<HTMLElement>>('menos');
  private readonly botonQuitar = viewChild<ElementRef<HTMLElement>>('quitar');
  private readonly botonMas = viewChild<ElementRef<HTMLElement>>('mas');
  private readonly pastilla = viewChild.required<ElementRef<HTMLElement>>('pastilla');
  private readonly numero = viewChild.required<ElementRef<HTMLElement>>('numero');
  private readonly golpes = viewChild.required<ElementRef<HTMLElement>>('golpes');

  protected ultima(): boolean { return this.linea().cantidad === 1; }
  protected tope(): boolean { return enTope(this.linea().cantidad); }

  constructor() {
    // Si el foco tiene que venir a esta línea (se preguntó, se canceló o se
    // deshizo), se le da en cuanto está pintada, y se olvida el encargo.
    afterRenderEffect(() => {
      const f = this.canasta.focoLinea();
      if (!f || f.id !== this.id()) return;
      const boton = { menos: this.botonMenos, quitar: this.botonQuitar, mas: this.botonMas }[f.que];
      boton()?.nativeElement.focus();
      this.canasta.enfocarLinea(null);
    });
    let era = 0; // la primera vez no se anima (numeroQueEntra no hace nada desde 0)
    afterRenderEffect(() => {
      const n = this.linea().cantidad;
      numeroQueEntra(this.numero().nativeElement, era, n);
      era = n;
    });
  }

  // En el tope el + no suma (solo avisa): ni "+1" ni destello. Con la última
  // unidad el − pregunta antes de quitar: todavía no se quitó nada.
  protected alMas(): void {
    if (!this.tope()) {
      soltarGolpe(this.golpes().nativeElement, '+1');
      destellar(this.pastilla().nativeElement);
    }
    this.mas.emit();
  }

  protected alMenos(): void {
    if (!this.ultima()) soltarGolpe(this.golpes().nativeElement, '−1');
    this.menos.emit();
  }
}
