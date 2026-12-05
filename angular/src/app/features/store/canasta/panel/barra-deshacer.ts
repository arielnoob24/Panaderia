import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, signal, viewChild } from '@angular/core';
import { textoBorrado } from '../../../../core/pedido/pedido';
import { PedidoService } from '../../../../core/pedido/pedido.service';
import { CanastaService } from '../canasta.service';

const ESPERA_DESHACER = 12000;

// ---- La barra de deshacer ---------------------------------------------------
// Como frontend/src/pedido/BarraDeshacer.jsx. Vive fuera del panel porque se
// quita desde dos sitios, la ficha y la canasta; el cerco del foco del panel
// la cuenta como anexo. Se va sola a los 12 s, pero el reloj se para
// mientras tiene el foco o el puntero encima: quien la está leyendo no
// tiene que ver cómo se le escapa (WCAG 2.2.1).
@Component({
  selector: 'app-barra-deshacer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `:host { display: contents; }`,
  template: `
    <div #barra class="deshacer-barra" [hidden]="!borrado()" [attr.inert]="canasta.pide() ? '' : null"
         (focusin)="foco.set(true)" (focusout)="alPerderFoco($event)"
         (pointerenter)="puntero.set(true)" (pointerleave)="puntero.set(false)">
      <p class="deshacer-texto">{{ texto() }}</p>
      <button #deshacer class="deshacer-boton" type="button" (click)="canasta.deshacer(borrado())">Deshacer</button>
    </div>
  `,
})
export class BarraDeshacer {
  protected readonly canasta = inject(CanastaService);
  protected readonly borrado = inject(PedidoService).borrado;
  protected readonly foco = signal(false);
  protected readonly puntero = signal(false);
  private readonly barra = viewChild.required<ElementRef<HTMLElement>>('barra');
  private readonly deshacer = viewChild.required<ElementRef<HTMLElement>>('deshacer');

  protected texto(): string { return textoBorrado(this.borrado()); }

  // Lo que le queda al reloj, y de qué borrado: cada borrado es un objeto
  // nuevo, así que quitar otra cosa vuelve a dar los 12 s enteros.
  private queda = ESPERA_DESHACER;
  private deQuien: unknown = null;

  constructor() {
    effect(() => {
      this.canasta.barra = this.barra().nativeElement;
      this.canasta.deshacerBoton = this.deshacer().nativeElement;
    });
    effect((alLimpiar) => {
      const borrado = this.borrado();
      // Escondida ya no tiene ni foco ni puntero encima.
      if (!borrado) { this.foco.set(false); this.puntero.set(false); return; }
      if (this.deQuien !== borrado) { this.deQuien = borrado; this.queda = ESPERA_DESHACER; }
      if (this.foco() || this.puntero()) return;
      const desde = Date.now();
      const reloj = setTimeout(() => this.canasta.olvidar(borrado), Math.max(this.queda, 0));
      alLimpiar(() => { clearTimeout(reloj); this.queda -= Date.now() - desde; });
    });
  }

  // Pasar de un elemento a otro dentro de la barra no cuenta como irse.
  protected alPerderFoco(e: FocusEvent): void {
    if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) this.foco.set(false);
  }
}
