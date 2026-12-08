import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { pedirApi } from '../../../core/api';
import { dinero } from '../../../core/catalogo/producto';
import { marcaBonita } from '../../../core/pedido/pedido';
import { AvisosService } from '../../../core/avisos.service';
import { cargar, dia, numero, textoDeFallo } from '../comun/admin';
import { conSigno, consultaKardex, costoClaro, cant, documentoClaro, metodoTexto } from '../comun/inventario';
import { Seccion } from '../comun/seccion';

// ---- Panel, Kárdex: cada movimiento de cada material, con su costo ---------------------------
// Lo pide el SRS de inventario (R3). Cada entrada (compra, inventario inicial,
// ajuste) y cada salida (producción) con su fecha, su documento (la orden de
// compra, la tanda o el ajuste), la cantidad en la unidad de producción, el
// costo unitario del lote, el total y el saldo que queda en cantidad y en
// valor. Se filtra por fechas, material, tipo, proveedor y método. Abajo, las
// capas de costo vigentes: los lotes con saldo y el orden en que saldrán
// según el método de su material. Costos y valores solo los trae la API a
// quien tiene reportes.ver. Se ven los 500 movimientos más recientes.

interface Movimiento {
  fecha: string; material: string; nombre: string; unidad: string; metodo: string; tipo: string; documento: string;
  recepcion: string | null; lote: string; proveedor: string | null; cantidad: number;
  costoUnitario: number | null; valor: number | null; saldo: number; saldoValor: number | null;
}
interface Capa {
  material: string; nombre: string; unidad: string; metodo: string; lote: string; ingreso: string; caduca: string | null;
  caducado: boolean; proveedor: string | null; saldo: number; costoUnitario: number | null; valor: number | null; orden: number | null;
}
interface Kardex {
  costos: boolean; total: number; movimientos: Movimiento[]; capas: Capa[];
  materiales: { codigo: string; nombre: string }[]; proveedores: { codigo: string; nombre: string }[];
}

const texto = () => new FormControl('', { nonNullable: true });
const TIPOS = ['Compra', 'Producción', 'Ajuste', 'Inventario inicial'];
const METODOS = ['FEFO', 'FIFO', 'LIFO', 'PROM'];

@Component({
  selector: 'app-admin-kardex',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Seccion, ReactiveFormsModule],
  template: `
    <app-seccion id="admin-kardex" titulo="Kárdex" que="el kárdex" [carga]="carga">
      @if (carga.datos(); as d) {
        <p class="admin-nota">El kárdex es el historial de cada insumo: lo que entró (compras), lo que salió (horneadas y ajustes), a qué costo y cuánto quedó después de cada movimiento.</p>
        <form class="admin-formulario" [formGroup]="form" (ngSubmit)="filtrar()" novalidate aria-labelledby="admin-kardex-filtros">
          <h3 id="admin-kardex-filtros" class="admin-subtitulo">Filtros</h3>
          <div class="admin-campos">
            <label class="admin-campo"><span>Desde</span><input type="date" formControlName="desde" /></label>
            <label class="admin-campo"><span>Hasta</span><input type="date" formControlName="hasta" /></label>
            <label class="admin-campo"><span>Material</span>
              <select formControlName="material"><option value="">Todos</option>
                @for (m of d.materiales; track m.codigo) { <option [value]="m.codigo">{{ m.nombre }}</option> }
              </select>
            </label>
            <label class="admin-campo"><span>Tipo</span>
              <select formControlName="tipo"><option value="">Todos</option>@for (t of tipos; track t) { <option [value]="t">{{ t }}</option> }</select>
            </label>
            <label class="admin-campo"><span>Proveedor</span>
              <select formControlName="proveedor"><option value="">Todos</option>
                @for (p of d.proveedores; track p.codigo) { <option [value]="p.codigo">{{ p.nombre }}</option> }
              </select>
            </label>
            <label class="admin-campo"><span>Método</span>
              <select formControlName="metodo"><option value="">Todos</option>@for (m of metodos; track m) { <option [value]="m">{{ m }}</option> }</select>
            </label>
          </div>
          @if (error()) { <p class="admin-error" role="alert">{{ error() }}</p> }
          <div class="admin-acciones">
            <button class="cuenta-pedido-otra admin-guardar" type="submit" [attr.aria-disabled]="trabajando() || null">{{ trabajando() ? 'Buscando…' : 'Filtrar' }}</button>
            <button class="admin-ver-mov" type="button" (click)="limpiar()">Quitar filtros</button>
          </div>
        </form>

        <h3 class="admin-subtitulo">Movimientos</h3>
        <p class="admin-nota" role="status">
          {{ d.total === 1 ? '1 movimiento' : d.total + ' movimientos' }}{{ d.total > d.movimientos.length ? ', se ven los ' + d.movimientos.length + ' más recientes' : '' }}.
          Cantidades en la unidad de producción de cada material. El total de cada fila va con hasta 4 decimales: sumados, dan lo que costó la tanda.
        </p>
        @if (d.movimientos.length) {
          <div class="admin-tabla-caja" role="region" aria-label="Movimientos del kárdex" tabindex="0">
            <table class="admin-tabla is-tarjetas">
              <thead>
                <tr>
                  <th scope="col">Fecha</th><th scope="col">Material</th><th scope="col">Tipo</th><th scope="col">Documento</th>
                  <th scope="col">Proveedor</th><th scope="col" class="is-cifra">Cantidad</th>
                  @if (d.costos) { <th scope="col" class="is-cifra">Costo</th><th scope="col" class="is-cifra">Total</th> }
                  <th scope="col" class="is-cifra">Saldo</th>
                  @if (d.costos) { <th scope="col" class="is-cifra">Saldo en valor</th> }
                </tr>
              </thead>
              <tbody>
                @for (m of d.movimientos.slice(0, cuantos()); track m.documento + m.lote + m.fecha) {
                  <tr>
                    <td data-etiqueta="Fecha">{{ marca(m.fecha) }}</td>
                    <th scope="row" class="is-texto">{{ m.nombre }}<small>{{ metodoTexto(m.metodo) }}</small></th>
                    <td data-etiqueta="Tipo">{{ m.tipo }}</td>
                    <td data-etiqueta="Documento" [title]="m.documento + ' · ' + m.lote">{{ documentoClaro(m.documento) }}@if (m.recepcion) {<small>{{ documentoClaro(m.recepcion) }}</small>}@if (m.lote !== m.documento) {<small>{{ documentoClaro(m.lote) }}</small>}</td>
                    <td data-etiqueta="Proveedor" class="is-texto">{{ m.proveedor || '—' }}</td>
                    <td data-etiqueta="Cantidad" class="is-cifra">{{ +m.cantidad > 0 ? '+' : '' }}{{ cant(m.cantidad, m.unidad) }}</td>
                    @if (d.costos) { <td data-etiqueta="Costo" class="is-cifra" [title]="'Costo por ' + m.unidad + ': ' + m.costoUnitario">{{ costoClaro(m.costoUnitario, m.unidad) }}</td><td data-etiqueta="Total" class="is-cifra">{{ conSigno(m.valor) }}</td> }
                    <td data-etiqueta="Saldo" class="is-cifra">{{ cant(m.saldo, m.unidad) }}</td>
                    @if (d.costos) { <td data-etiqueta="Saldo en valor" class="is-cifra">{{ dinero(+m.saldoValor!) }}</td> }
                  </tr>
                }
              </tbody>
            </table>
          </div>
          @if (d.movimientos.length > cuantos()) {
            <button class="admin-ver-mov" type="button" (click)="cuantos.set(cuantos() + 50)">
              Ver 50 más (se ven {{ cuantos() }} de {{ d.movimientos.length }})
            </button>
          }
        } @else {
          <p class="admin-vacio">No hay movimientos con esos filtros.</p>
        }

        <h3 class="admin-subtitulo">Lo que hay de cada compra</h3>
        <p class="admin-nota">Cada compra (lote) que todavía tiene algo, con su costo, y en qué orden se va a gastar (1 se gasta primero). Lo caducado ya no se usa.</p>
        @if (d.capas.length) {
          <div class="admin-tabla-caja" role="region" aria-label="Capas de costo vigentes" tabindex="0">
            <table class="admin-tabla is-tarjetas">
              <thead>
                <tr>
                  <th scope="col">Material</th><th scope="col" class="is-cifra">Sale</th><th scope="col">Lote</th><th scope="col">Entró</th>
                  <th scope="col">Caduca</th><th scope="col">Proveedor</th><th scope="col" class="is-cifra">Saldo</th>
                  @if (d.costos) { <th scope="col" class="is-cifra">Costo</th><th scope="col" class="is-cifra">Valor</th> }
                </tr>
              </thead>
              <tbody>
                @for (c of d.capas; track c.lote) {
                  <tr>
                    <th scope="row" class="is-texto">{{ c.nombre }}<small>{{ metodoTexto(c.metodo) }}</small></th>
                    <td data-etiqueta="Sale" class="is-cifra">{{ c.caducado ? 'Caducado' : c.orden + '.º' }}</td>
                    <td data-etiqueta="Lote" [title]="c.lote">{{ documentoClaro(c.lote) }}</td>
                    <td data-etiqueta="Entró">{{ marca(c.ingreso) }}</td>
                    <td data-etiqueta="Caduca">{{ c.caduca ? dia(c.caduca) : '—' }}</td>
                    <td data-etiqueta="Proveedor" class="is-texto">{{ c.proveedor || '—' }}</td>
                    <td data-etiqueta="Saldo" class="is-cifra">{{ cant(c.saldo, c.unidad) }}</td>
                    @if (d.costos) { <td data-etiqueta="Costo" class="is-cifra" [title]="'Costo por ' + c.unidad + ': ' + c.costoUnitario">{{ costoClaro(c.costoUnitario, c.unidad) }}</td><td data-etiqueta="Valor" class="is-cifra">{{ dinero(+c.valor!) }}</td> }
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <p class="admin-vacio">No hay lotes con saldo con esos filtros.</p>
        }
      }
    </app-seccion>
  `,
})
export class KardexAdmin {
  protected readonly carga = cargar<Kardex>('/admin/kardex');
  protected readonly form = new FormGroup({ desde: texto(), hasta: texto(), material: texto(), tipo: texto(), proveedor: texto(), metodo: texto() });
  protected readonly trabajando = signal(false);
  // Los movimientos se ven de 50 en 50: con cientos, la página medía metros.
  protected readonly cuantos = signal(50);
  protected readonly error = signal('');
  protected readonly tipos = TIPOS;
  protected readonly metodos = METODOS;
  protected readonly numero = numero;
  protected readonly cant = cant;
  protected readonly metodoTexto = metodoTexto;
  protected readonly dinero = dinero;
  protected readonly costoClaro = costoClaro;
  protected readonly documentoClaro = documentoClaro;
  protected readonly conSigno = conSigno;
  protected readonly dia = dia;
  protected readonly marca = (f: string) => marcaBonita(new Date(f));
  private readonly http = inject(HttpClient);
  private readonly avisos = inject(AvisosService);

  protected async filtrar(): Promise<void> {
    if (this.trabajando()) return;
    const v = this.form.getRawValue();
    if (v.desde && v.hasta && v.desde > v.hasta) { this.error.set('La fecha «desde» va antes de «hasta».'); return; }
    this.trabajando.set(true);
    this.error.set('');
    try {
      const d = await pedirApi<Kardex>(this.http, '/admin/kardex' + consultaKardex(v), { espera: 10000 });
      this.carga.ponerDatos(d);
      this.cuantos.set(50);
      this.avisos.avisar(`${d.total === 1 ? 'Un movimiento' : d.total + ' movimientos'} y ${d.capas.length} ${d.capas.length === 1 ? 'capa' : 'capas'} vigentes.`);
    } catch (e) {
      this.error.set(textoDeFallo(e));
    } finally {
      this.trabajando.set(false);
    }
  }

  protected limpiar(): void {
    this.form.reset();
    void this.filtrar();
  }
}
