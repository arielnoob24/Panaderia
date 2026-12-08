import { HttpClient } from '@angular/common/http';
import { documentoClaro, numeroDe } from '../comun/inventario';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { PanelService } from '../../../core/admin/panel.service';
import { dinero } from '../../../core/catalogo/producto';
import { marcaBonita } from '../../../core/pedido/pedido';
import { AvisosService } from '../../../core/avisos.service';
import { Carga, Llamada, cargar, dia, numero } from '../comun/admin';
import { Cargando, Seccion } from '../comun/seccion';

// ---- Panel, Inventario: lo que hay en bodega ---------------------------------------------
// Como frontend/src/admin/Inventario.jsx. Solo lectura: los materiales con lo
// que queda y una alerta si bajaron del mínimo, los lotes caducados o que
// caducan en 30 días, y producido contra vendido de cada producto. Cada
// material abre sus movimientos (el kárdex). Quien tiene inventario.ajustar
// corrige la existencia de un producto (merma, conteo) con su motivo: la base
// no la deja bajo 0 y guarda quién lo hizo. Los valores y costos solo los
// trae la API para quien tiene reportes.ver: sin ellos, no se pintan.

interface Material {
  codigo: string; nombre: string; unidad: string; unidadCompra: string;
  existencia: number; existenciaCompra: number; minimo: number; bajoMinimo: boolean; valor: number | null;
}
interface Inventario {
  costos: boolean;
  materiales: Material[];
  caducan: { lote: string; material: string; saldo: number; unidad: string; caduca: string; caducado: boolean }[];
  productos: ProductoInv[];
}
interface ProductoInv {
  producto: string; tamanoCodigo: string; nombre: string; tamano: string;
  producido: number; vendido: number; ajustado: number; existencia: number; precio: number; costo: number | null;
}
interface Movimiento { tipo: string; documento: string; fecha: string; cantidad: number; saldo: number; valor: number | null; }

const con = (n: unknown, unidad: string) => `${numero(n)} ${unidad}`;

// Los movimientos de un material, que se piden al abrirlo.
@Component({
  selector: 'app-movimientos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Cargando],
  template: `
    @if (carga.fase() !== 'listo') {
      <app-cargando [carga]="carga" [que]="'los movimientos de ' + nombre()" (reintentar)="carga.recargar()" />
    } @else if (!carga.datos()?.length) {
      <p class="admin-vacio">{{ nombre() }} todavía no tiene movimientos.</p>
    } @else {
      <ul class="admin-movimientos" [attr.aria-label]="'Movimientos de ' + nombre()">
        <!-- El kárdex no cambia de orden mientras se mira: basta su posición. -->
        @for (m of carga.datos(); track $index) {
          <li>
            <span class="admin-mov-quien">{{ m.tipo }} · {{ m.documento }}<small>{{ marca(m.fecha) }}</small></span>
            <span class="admin-mov-cifras">
              {{ +m.cantidad > 0 ? '+' : '' }}{{ numero(m.cantidad) }}
              <small>queda {{ numero(m.saldo) }}{{ costos() && m.valor !== null ? ' · ' + dinero(+m.valor) : '' }}</small>
            </span>
          </li>
        }
      </ul>
    }
  `,
})
export class Movimientos implements OnInit {
  readonly codigo = input.required<string>();
  readonly nombre = input.required<string>();
  readonly costos = input(false);

  protected carga!: Carga<Movimiento[]>;
  private readonly http = inject(HttpClient);
  protected readonly numero = numero;
  protected readonly dinero = dinero;
  protected readonly marca = (f: string) => marcaBonita(new Date(f));

  ngOnInit(): void {
    this.carga = new Carga<Movimiento[]>(this.http, `/admin/inventario/${this.codigo()}`, 'movimientos');
  }
}

// Un producto: producido, vendido, ajustado y lo que queda; con permiso, "Ajustar".
@Component({
  selector: 'li[app-producto-inv]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  host: { class: 'admin-producto-inv' },
  template: `
    <div class="admin-producto-inv-fila">
      <span>{{ nombre() }}
        <small>
          {{ +x().producido > 0 ? 'producido ' + x().producido : 'sin producción registrada' }} · vendido {{ x().vendido }}{{ +x().ajustado ? ' · ajustado ' + (+x().ajustado > 0 ? '+' : '') + x().ajustado : '' }}{{ costos() && x().costo !== null ? ' · costo ' + dinero(+x().costo!) : '' }}
        </small>
      </span>
      <strong>{{ x().existencia }} en existencia</strong>
    </div>
    @if (puedeAjustar()) {
      <div class="admin-acciones">
        <button class="admin-ver-mov" type="button" [attr.aria-expanded]="abierto()" [attr.aria-label]="'Ajustar la existencia de ' + nombre()"
                (click)="abrir()">Ajustar</button>
      </div>
    }
    @if (abierto()) {
      <form class="admin-campos admin-vende-form" (ngSubmit)="ajustar()" (input)="api.error.set('')" novalidate
            [attr.aria-label]="'Ajustar la existencia de ' + nombre()">
        <label class="admin-campo"><span>Unidades (+ suma, − quita)</span>
          <input type="text" inputmode="numeric" autocomplete="off" maxlength="6" [formControl]="cantidad" placeholder="-3" /></label>
        <label class="admin-campo admin-ancho"><span>Motivo</span>
          <input type="text" autocomplete="off" maxlength="200" [formControl]="motivo" placeholder="Merma: se quemó una bandeja" /></label>
        <button class="cuenta-pedido-otra admin-guardar" type="submit" [attr.aria-disabled]="api.trabajando() || null">Guardar el ajuste</button>
      </form>
    }
    @if (api.error()) { <p class="admin-error" role="alert">{{ api.error() }}</p> }
  `,
})
export class ProductoInvItem {
  readonly x = input.required<ProductoInv>();
  readonly costos = input(false);
  readonly puedeAjustar = input(false);
  readonly cambio = output<void>();

  protected readonly api = new Llamada();
  protected readonly abierto = signal(false);
  protected readonly cantidad = new FormControl('', { nonNullable: true });
  protected readonly motivo = new FormControl('', { nonNullable: true });
  protected readonly nombre = computed(() => this.x().nombre + (this.x().tamano === 'Único' ? '' : ' ' + this.x().tamano));
  protected readonly dinero = dinero;
  private readonly avisos = inject(AvisosService);

  protected abrir(): void {
    this.abierto.set(!this.abierto());
    this.api.error.set('');
  }

  protected async ajustar(): Promise<void> {
    if (this.api.trabajando()) return;
    const n = Number(this.cantidad.value.trim().replace('−', '-'));
    const motivo = this.motivo.value.replace(/\s+/g, ' ').trim();
    if (!Number.isInteger(n) || n === 0) { this.api.error.set('Escribe cuántas unidades: un entero distinto de 0 (con - para quitar).'); return; }
    if (!motivo) { this.api.error.set('Escribe el motivo del ajuste.'); return; }
    const x = this.x();
    const hecho = await this.api.hacer<{ existencia: number }>(`/admin/productos/${x.producto}/${x.tamanoCodigo}/ajuste`, 'POST', { cantidad: n, motivo });
    if (!hecho) return;
    this.cantidad.setValue('');
    this.motivo.setValue('');
    this.abierto.set(false);
    this.avisos.avisar(`Ajuste guardado: de ${this.nombre()} quedan ${hecho.datos.existencia}.`);
    this.cambio.emit();
  }
}

@Component({
  selector: 'li[app-material]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Movimientos],
  host: { class: 'admin-material' },
  template: `
    <div class="admin-material-cabeza">
      <strong>{{ m().nombre }}</strong>
      @if (m().bajoMinimo) { <span class="admin-estado is-abierto">Bajo el mínimo</span> }
    </div>
    <p class="admin-material-datos">
      Hay {{ con(m().existencia, m().unidad) }}{{ +m().existencia > 0 ? ' (' + con(m().existenciaCompra, m().unidadCompra) + ')' : '' }}
      · mínimo {{ con(m().minimo, m().unidad) }}{{ costos() && m().valor !== null ? ' · vale ' + dinero(+m().valor!) : '' }}
    </p>
    <button class="admin-ver-mov" type="button" [attr.aria-expanded]="abierto()"
            [attr.aria-label]="(abierto() ? 'Ocultar' : 'Ver') + ' los movimientos de ' + m().nombre"
            (click)="abierto.set(!abierto())">{{ abierto() ? 'Ocultar movimientos' : 'Ver movimientos' }}</button>
    @if (abierto()) { <app-movimientos [codigo]="m().codigo" [nombre]="m().nombre" [costos]="costos()" /> }
  `,
})
export class MaterialItem {
  readonly m = input.required<Material>();
  readonly costos = input(false);
  protected readonly abierto = signal(false);
  protected readonly con = con;
  protected readonly dinero = dinero;
}

@Component({
  selector: 'app-admin-inventario',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Seccion, ProductoInvItem, MaterialItem],
  template: `
    <app-seccion id="admin-inventario" titulo="Inventario" que="el inventario" [carga]="carga">
      @if (carga.datos(); as d) {
        @if (sinNada()) { <p class="admin-nota">Todavía no se ha recibido ninguna compra: las existencias están en cero.</p> }
        <h3 class="admin-subtitulo">Materiales</h3>
        <div class="admin-filtros" role="group" aria-label="Qué materiales ver">
          <button type="button" class="admin-filtro" [attr.aria-pressed]="ver() === 'todos'" (click)="elegir('todos')">Todos ({{ d.materiales.length }})</button>
          <button type="button" class="admin-filtro" [attr.aria-pressed]="ver() === 'bajos'" (click)="elegir('bajos')">Bajo el mínimo ({{ bajos().length }})</button>
        </div>
        @if (lista().length) {
          <ul class="admin-materiales">
            @for (m of lista(); track m.codigo) { <li app-material [m]="m" [costos]="d.costos"></li> }
          </ul>
        } @else {
          <p class="admin-vacio">Ningún material está bajo el mínimo.</p>
        }

        @if (d.caducan.length) {
          <h3 class="admin-subtitulo">Caducados o por caducar en 30 días</h3>
          <ul class="admin-lista admin-caducan">
            @for (l of d.caducan; track l.lote) {
              <li>
                <span>{{ l.material }}<small>{{ con(l.saldo, l.unidad) }} · <span [title]="l.lote">{{ documentoClaro(l.lote) }}</span></small></span>
                <strong>{{ l.caducado ? 'Caducó el ' : 'Caduca el ' }}{{ dia(l.caduca) }}</strong>
              </li>
            }
          </ul>
        }

        <h3 class="admin-subtitulo">Productos: producido y vendido</h3>
        @if (d.productos.length) {
          <ul class="admin-lista admin-productos-inv">
            @for (x of d.productos; track x.nombre + '-' + x.tamano) {
              <li app-producto-inv [x]="x" [costos]="d.costos" [puedeAjustar]="puedeAjustar()" (cambio)="recargarProducto()"></li>
            }
          </ul>
        } @else {
          <p class="admin-vacio">Todavía no hay producción ni ventas.</p>
        }
      }
    </app-seccion>
  `,
})
export class InventarioAdmin {
  protected readonly documentoClaro = documentoClaro;
  protected readonly numeroDe = numeroDe;
  protected readonly carga = cargar<Inventario>('/admin/inventario');
  protected readonly puedeAjustar = computed(() => this.panel.permisos().includes('inventario.ajustar'));
  private readonly panel = inject(PanelService);
  protected readonly ver = signal<'todos' | 'bajos'>('todos');
  protected readonly bajos = computed(() => this.carga.datos()?.materiales.filter((m) => m.bajoMinimo) ?? []);
  protected readonly sinNada = computed(() => !!this.carga.datos()?.materiales.every((m) => Number(m.existencia) === 0));
  protected readonly lista = computed(() => (this.ver() === 'bajos' ? this.bajos() : this.carga.datos()?.materiales ?? []));
  protected readonly con = con;
  protected readonly dia = dia;
  protected readonly dinero = dinero;
  private readonly avisos = inject(AvisosService);

  // Después de un ajuste se vuelve a leer: la base es la que sabe cuánto queda.
  protected recargarProducto(): void {
    this.carga.recargar();
  }

  protected elegir(cual: 'todos' | 'bajos'): void {
    this.ver.set(cual);
    const n = this.lista().length;
    this.avisos.avisar(`Mostrando ${n} ${n === 1 ? 'material' : 'materiales'}.`);
  }
}
