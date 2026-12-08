import { ChangeDetectionStrategy, Component, effect, input, signal } from '@angular/core';
import { PedidoGuardado } from '../../../core/almacenamiento/historial';
import { dinero } from '../../../core/catalogo/producto';
import { descargar, pedidosACsv } from '../../../core/cuenta/csv';
import { Resumen, baseComoArchivo, resumenDePedidos } from '../../../core/cuenta/sqlite';

// ---- Tu resumen, arriba de Mis pedidos -------------------------------------------
// Como frontend/src/cuenta/ResumenPedidos.jsx: cuántos pedidos, cuánto se ha
// gastado y lo que más se pide, calculado con SQL sobre SQLite en el
// navegador (core/cuenta/sqlite.ts). Y dos descargas: los pedidos en CSV y
// la base .sqlite entera. No pide nada nuevo a la API.

// La marca de orden de bytes (U+FEFF) que dice a Excel que el CSV es UTF-8.
const BOM = String.fromCharCode(0xfeff);
// El nombre del archivo con el día: mis-pedidos-2026-11-24.csv
const conFecha = (base: string, ext: string) => `${base}-${new Date().toISOString().slice(0, 10)}.${ext}`;

@Component({
  selector: 'app-resumen-pedidos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `:host { display: contents; }`,
  template: `
    <section class="cuenta-resumen" aria-labelledby="cuenta-resumen-titulo">
      <h2 id="cuenta-resumen-titulo" class="cuenta-resumen-titulo">Tu resumen</h2>
      @if (resumen() === undefined) { <p class="cuenta-resumen-nota" role="status">Calculando tu resumen…</p> }
      @if (resumen() === null) { <p class="cuenta-resumen-nota" role="status">No se pudo calcular el resumen ahora. Tus pedidos siguen abajo.</p> }
      @if (resumen(); as r) {
        <dl class="cuenta-pedido-cuentas cuenta-resumen-cifras">
          <div><dt>Pedidos (sin los cancelados)</dt><dd>{{ r.pedidos }}</dd></div>
          <div><dt>En total</dt><dd>{{ dinero(r.gastado) }}</dd></div>
          <div><dt>Por pedido, en promedio</dt><dd>{{ dinero(r.promedio) }}</dd></div>
        </dl>
        @if (r.masPedidos.length) {
          <h3 class="cuenta-resumen-sub">Lo que más pides</h3>
          <ol class="cuenta-resumen-lista">
            @for (x of r.masPedidos; track x.nombre) {
              <li><span>{{ x.nombre }}</span><span>{{ x.unidades }} {{ x.unidades === 1 ? 'unidad' : 'unidades' }}</span></li>
            }
          </ol>
        }
      }
      <p class="cuenta-resumen-acciones">
        <button class="cuenta-pedido-otra cuenta-resumen-csv" type="button" (click)="bajarCsv()">Descargar en Excel</button>
        @if (resumen()) {
          <button class="cuenta-pedido-otra cuenta-resumen-sqlite" type="button" (click)="bajarBase()">Guardar una copia</button>
        }
      </p>
    </section>
  `,
})
export class ResumenPedidos {
  readonly pedidos = input.required<PedidoGuardado[]>();
  // undefined mientras se calcula; null si sql.js no se pudo cargar.
  protected readonly resumen = signal<Resumen | null | undefined>(undefined);
  protected readonly dinero = dinero;

  constructor() {
    effect((alLimpiar) => {
      const pedidos = this.pedidos().filter((p) => p.estado !== 'Cancelado');
      let vigente = true;
      alLimpiar(() => { vigente = false; });
      this.resumen.set(undefined);
      resumenDePedidos(pedidos).then(
        (r) => { if (vigente) this.resumen.set(r); },
        () => { if (vigente) this.resumen.set(null); },
      );
    });
  }

  protected bajarCsv(): void {
    descargar(conFecha('mis-pedidos', 'csv'), BOM + pedidosACsv(this.pedidos()), 'text/csv;charset=utf-8');
  }

  protected async bajarBase(): Promise<void> {
    const bytes = await baseComoArchivo(this.pedidos());
    descargar(conFecha('mis-pedidos', 'sqlite'), bytes as BlobPart, 'application/vnd.sqlite3');
  }
}
