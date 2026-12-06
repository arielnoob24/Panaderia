import { ChangeDetectionStrategy, Component, ElementRef, input, output, viewChild } from '@angular/core';
import { Carga } from './admin';

// ---- Lo que se ve mientras una lista espera a la API, o si falla -------------------
// Como frontend/src/admin/Cargando.jsx.
@Component({
  selector: 'app-cargando',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (carga().fase() === 'cargando') {
      <p class="admin-vacio" role="status">Cargando {{ que() }}…</p>
    } @else {
      <div class="admin-fallo" role="alert">
        <p>{{ carga().texto() }}</p>
        <button class="cuenta-pedido-otra" type="button" (click)="reintentar.emit()">Intentar otra vez</button>
      </div>
    }
  `,
})
export class Cargando {
  readonly carga = input.required<Carga<unknown>>();
  readonly que = input.required<string>();
  readonly reintentar = output();
}

// ---- Una sección del panel -------------------------------------------------------------
// Como frontend/src/admin/Seccion.jsx: su título (h2) siempre, y debajo lo
// que llegó de la API, o el "Cargando…" / el fallo. El título se puede
// enfocar: cuando algo sale de la lista (un pedido que se cierra) o se
// reintenta la carga, el foco va ahí y no se pierde en el body.
@Component({
  selector: 'app-seccion',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Cargando],
  template: `
    <section [attr.aria-labelledby]="id() + '-titulo'">
      <h2 #h2 [id]="id() + '-titulo'" class="admin-titulo" tabindex="-1">{{ titulo() }}</h2>
      @if (carga().fase() === 'listo') {
        <ng-content />
      } @else {
        <app-cargando [carga]="carga()" [que]="que()" (reintentar)="reintentar()" />
      }
    </section>
  `,
})
export class Seccion {
  readonly id = input.required<string>();
  readonly titulo = input.required<string>();
  readonly que = input.required<string>();
  readonly carga = input.required<Carga<unknown>>();
  private readonly h2 = viewChild.required<ElementRef<HTMLElement>>('h2');

  enfocar(): void {
    this.h2().nativeElement.focus();
  }

  protected reintentar(): void {
    this.carga().recargar();
    this.enfocar();
  }
}
