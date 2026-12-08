import { ChangeDetectionStrategy, Component, ElementRef, Injector, OnInit, afterNextRender, inject, input, output, signal, viewChild } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { AvisosService } from '../../../core/avisos.service';
import { Llamada, aNumero, cargar, enfocarLuego, numero } from '../comun/admin';
import { cantidadRecetaBuena } from '../comun/inventario';
import { Seccion } from '../comun/seccion';

// ---- Panel, Recetas: lo que lleva cada producto de elaboración propia ------------------------
// Lo pide el SRS de inventario (R1): las recetas de los productos de las
// categorías con receta (hoy Panes) se editan aquí. Cada línea dice cuánto
// de un material lleva UNA unidad del producto en ese tamaño, en la unidad de
// producción del material (g, ml o u): al registrar una tanda, la base
// multiplica y descuenta de los lotes. Guardar reemplaza la receta entera.
// Abajo, la auditoría: qué otras categorías tienen productos con receta
// propia (los de reventa, como las bebidas, no cuentan).

interface LineaReceta { material: string; nombre: string; cantidad: number; unidad: string; }
interface Receta { producto: string; tamano: string; nombre: string; categoria: string; lineas: LineaReceta[]; }
interface MaterialReceta { codigo: string; nombre: string; unidad: string; }
interface DatosRecetas {
  productos: Receta[];
  categorias: string[];
  otras: { categoria: string; conReceta: number }[];
  materiales: MaterialReceta[];
}

// Lo que va por unidad (huevos) en fracción no se imagina: "0,05 u de
// Huevos" se acompaña de cuántos lleva una tanda de 20 ("1 por tanda de 20").
const TANDA = 20;
const porTanda = (l: LineaReceta): string => {
  const n = Number(l.cantidad);
  if (l.unidad !== 'u' || Number.isInteger(n)) return '';
  return ` (${numero(n * TANDA)} por tanda de ${TANDA})`;
};

const fila = (material = '', cantidad = '') => new FormGroup({
  material: new FormControl(material, { nonNullable: true }),
  cantidad: new FormControl(cantidad, { nonNullable: true }),
});

@Component({
  selector: 'app-editar-receta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  template: `
    <form class="admin-formulario" [formGroup]="form" (ngSubmit)="guardar()" (input)="api.error.set('')" (change)="api.error.set('')" novalidate
          [attr.aria-label]="'Receta de ' + r().nombre">
      <p class="admin-nota">Lo que lleva <strong>una</strong> unidad de {{ r().nombre }}, en la unidad de producción de cada material.</p>
      <div formArrayName="lineas" class="admin-lineas-receta">
        @for (g of lineas.controls; track g; let i = $index) {
          <div class="admin-campos admin-linea-receta" [formGroupName]="i">
            <label class="admin-campo"><span>Material {{ i + 1 }}</span>
              <select formControlName="material">
                @for (m of materiales(); track m.codigo) { <option [value]="m.codigo">{{ m.nombre }} ({{ m.unidad }})</option> }
              </select>
            </label>
            <label class="admin-campo"><span>Cantidad<span class="sr-only"> del material {{ i + 1 }}</span></span>
              <span class="admin-precio-caja">
                <input type="text" inputmode="decimal" autocomplete="off" formControlName="cantidad"
                       [attr.aria-invalid]="(api.error() && !cantidadRecetaBuena(g.controls.cantidad.value)) || null" />
                <span aria-hidden="true">{{ unidadDe(g.controls.material.value) }}</span>
              </span>
            </label>
            <button class="admin-ver-mov" type="button" [attr.aria-label]="'Quitar el material ' + (i + 1)" (click)="quitar(i)">Quitar</button>
          </div>
        }
      </div>
      @if (api.error()) { <p class="admin-error" role="alert">{{ api.error() }}</p> }
      <div class="admin-acciones">
        <button class="admin-ver-mov" type="button" (click)="agregar()">Agregar material</button>
        <button class="cuenta-pedido-otra admin-guardar" type="submit" [attr.aria-disabled]="api.trabajando() || null">{{ api.trabajando() ? 'Guardando…' : 'Guardar receta' }}</button>
        <button class="admin-ver-mov" type="button" (click)="cerrar.emit()">Cancelar</button>
      </div>
    </form>
  `,
})
export class EditarReceta implements OnInit {
  readonly r = input.required<Receta>();
  readonly materiales = input.required<MaterialReceta[]>();
  readonly guardada = output<Receta>();
  readonly cerrar = output();

  protected readonly api = new Llamada();
  protected readonly lineas = new FormArray<ReturnType<typeof fila>>([]);
  protected readonly form = new FormGroup({ lineas: this.lineas });
  protected readonly cantidadRecetaBuena = cantidadRecetaBuena;
  private readonly avisos = inject(AvisosService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  ngOnInit(): void {
    for (const l of this.r().lineas) this.lineas.push(fila(l.material, String(Number(l.cantidad))));
    // Un pan sin receta empieza por la harina (antes salía el primero por
    // orden alfabético, un agua de reventa).
    const harina = this.materiales().find((m) => /^harina de trigo/i.test(m.nombre)) ?? this.materiales()[0];
    if (!this.lineas.length) this.lineas.push(fila(harina?.codigo ?? ''));
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('select')?.focus(), { injector: this.injector });
  }

  protected unidadDe(codigo: string): string {
    return this.materiales().find((m) => m.codigo === codigo)?.unidad ?? '';
  }

  protected agregar(): void {
    const usados = new Set(this.lineas.controls.map((g) => g.controls.material.value));
    this.lineas.push(fila(this.materiales().find((m) => !usados.has(m.codigo))?.codigo ?? ''));
    const n = this.lineas.length;
    afterNextRender(() => this.host.nativeElement.querySelectorAll<HTMLElement>('select')[n - 1]?.focus(), { injector: this.injector });
  }

  protected quitar(i: number): void {
    this.lineas.removeAt(i);
    this.avisos.avisar(`Quitaste el material ${i + 1}.`);
    const selects = () => this.host.nativeElement.querySelectorAll<HTMLElement>('select');
    afterNextRender(() => (selects()[Math.min(i, selects().length - 1)] ?? this.host.nativeElement.querySelector<HTMLElement>('button'))?.focus(),
      { injector: this.injector });
  }

  protected async guardar(): Promise<void> {
    if (this.api.trabajando()) return;
    const lineas = this.lineas.getRawValue();
    if (!lineas.length) { this.api.error.set('Una receta lleva al menos un material.'); return; }
    const mala = lineas.findIndex((l) => !cantidadRecetaBuena(l.cantidad));
    if (mala >= 0) { this.api.error.set(`La cantidad del material ${mala + 1} va de más de 0 a 1000000 (hasta 3 decimales).`); return; }
    const vistos = new Set<string>();
    if (lineas.some((l) => vistos.size === vistos.add(l.material).size)) { this.api.error.set('Un material está dos veces en la receta.'); return; }
    const r = this.r();
    const hecho = await this.api.hacer<Receta>(`/admin/recetas/${r.producto}/${r.tamano}`, 'PUT',
      { lineas: lineas.map((l) => ({ material: l.material, cantidad: String(aNumero(l.cantidad)) })) });
    if (!hecho) return;
    this.guardada.emit(hecho.datos);
    this.avisos.avisar(`Guardaste la receta de ${r.nombre}.`);
  }
}

@Component({
  selector: 'li[app-receta]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EditarReceta],
  host: { class: 'admin-material' },
  template: `
    <div class="admin-material-cabeza">
      <h3 class="admin-proveedor-nombre">{{ r().nombre }}</h3>
      @if (!r().lineas.length) { <span class="admin-estado is-abierto">Sin receta</span> }
    </div>
    @if (r().lineas.length) {
      <p class="admin-material-datos">{{ resumen() }}</p>
    } @else {
      <p class="admin-material-datos">Sin receta no se puede registrar su producción.</p>
    }
    @if (editando()) {
      <app-editar-receta [r]="r()" [materiales]="materiales()" (guardada)="guardada($event)" (cerrar)="cerrar()" />
    } @else {
      <button #editar class="admin-ver-mov" type="button" [attr.aria-label]="'Editar receta de ' + r().nombre" (click)="editando.set(true)">Editar receta</button>
    }
  `,
})
export class RecetaItem {
  readonly r = input.required<Receta>();
  readonly materiales = input.required<MaterialReceta[]>();
  readonly cambio = output<Receta>();

  protected readonly editando = signal(false);
  private readonly editar = viewChild<ElementRef<HTMLElement>>('editar');
  private readonly injector = inject(Injector);

  protected resumen(): string {
    return this.r().lineas.map((l) => `${numero(l.cantidad)} ${l.unidad} de ${l.nombre}${porTanda(l)}`).join(' · ');
  }

  protected cerrar(): void {
    this.editando.set(false);
    enfocarLuego(this.injector, () => this.editar());
  }

  protected guardada(r: Receta): void {
    this.cambio.emit(r);
    this.cerrar();
  }
}

@Component({
  selector: 'app-admin-recetas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Seccion, RecetaItem],
  template: `
    <app-seccion id="admin-recetas" titulo="Recetas" que="las recetas" [carga]="carga">
      @if (carga.datos(); as d) {
        <p class="admin-nota">
          Se editan las recetas de {{ d.categorias.length ? d.categorias.join(', ') : 'ninguna categoría' }}. Cada cantidad es lo que lleva
          una unidad del producto, en g, ml o u; al registrar una tanda se descuenta de la bodega.
        </p>
        @if (d.productos.length) {
          <ul class="admin-materiales">
            @for (r of d.productos; track r.producto + r.tamano) {
              <li app-receta [r]="r" [materiales]="d.materiales" (cambio)="reemplazar($event)"></li>
            }
          </ul>
        } @else {
          <p class="admin-vacio">No hay productos en las categorías con receta.</p>
        }
        <h3 class="admin-subtitulo">Otras categorías de elaboración propia</h3>
        @if (d.otras.length) {
          <ul class="admin-lista admin-otras">
            @for (o of d.otras; track o.categoria) {
              <li><span>{{ o.categoria }}<small>tienen receta propia, pero sus recetas no se editan aquí todavía</small></span>
                <strong>{{ o.conReceta }} {{ o.conReceta === 1 ? 'producto' : 'productos' }}</strong></li>
            }
          </ul>
        } @else {
          <p class="admin-vacio">Ninguna otra categoría tiene productos con receta propia.</p>
        }
      }
    </app-seccion>
  `,
})
export class RecetasAdmin {
  protected readonly carga = cargar<DatosRecetas>('/admin/recetas');

  protected reemplazar(r: Receta): void {
    const d = this.carga.datos()!;
    this.carga.ponerDatos({ ...d, productos: d.productos.map((x) => (x.producto === r.producto && x.tamano === r.tamano ? r : x)) });
  }
}
