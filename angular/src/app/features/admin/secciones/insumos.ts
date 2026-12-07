import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, Injector, OnInit, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { AvisosService } from '../../../core/avisos.service';
import { Llamada, aNumero, cargar, enfocarLuego, limpios, numero } from '../comun/admin';
import { Unidad, factorSolo } from '../comun/inventario';
import { Seccion } from '../comun/seccion';

// ---- Panel, Insumos: los materiales, sus unidades y su método de costeo ----------------------
// Lo pide el SRS de inventario (R1 y R3). Cada material se compra en una
// unidad (saco, paquete, botellón) y se usa en otra, siempre g, ml o u; si la
// de compra es de la misma base, el factor de conversión lo pone la base (un
// saco de 50 kg son 50000 g) y aquí solo se enseña. Si no (se compra por
// unidad y se usa en gramos) se escribe a mano. El método de costeo dice de
// qué lote sale primero: FIFO, LIFO, FEFO (lo que caduca antes) o PROM. Un
// perecible solo sale por FEFO o FIFO. El método se cambia por material o
// para todo un tipo de material a la vez. La base revisa todo otra vez.

interface Material {
  codigo: string; nombre: string; tipo: string; tipoNombre: string; metodo: string; iva: string; ivaPorcentaje: number;
  unidadCompra: string; compra: string; unidadProduccion: string; produccion: string; factor: number;
  perecible: boolean; diasVida: number | null; minimo: number; activo: boolean; existencia: number; bajoMinimo: boolean;
  enRecetas: number; conLotes: boolean;
}
interface DatosInsumos {
  materiales: Material[];
  tipos: { codigo: string; nombre: string }[];
  metodos: { sigla: string; nombre: string }[];
  tarifas: { codigo: string; nombre: string; porcentaje: number }[];
  unidades: Unidad[];
}

const texto = (v = '') => new FormControl(v, { nonNullable: true });
const PERECIBLE = ['FEFO', 'FIFO'];

@Component({
  selector: 'app-material-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  template: `
    <form class="admin-formulario" [formGroup]="form" (ngSubmit)="guardar()" (input)="api.error.set('')" (change)="api.error.set('')" novalidate
          [attr.aria-label]="m() ? 'Editar ' + m()!.nombre : 'Nuevo material'">
      @if (!m()) { <h3 class="admin-subtitulo">Nuevo material</h3> }
      <div class="admin-campos">
        <label class="admin-campo admin-ancho"><span>Nombre</span><input #nombre type="text" autocomplete="off" formControlName="nombre" /></label>
        <label class="admin-campo"><span>Tipo</span>
          <select formControlName="tipo">@for (t of d().tipos; track t.codigo) { <option [value]="t.codigo">{{ t.nombre }}</option> }</select>
        </label>
        <label class="admin-campo"><span>IVA con que se compra</span>
          <select formControlName="iva">@for (t of d().tarifas; track t.codigo) { <option [value]="t.codigo">{{ t.nombre }}</option> }</select>
        </label>
        <label class="admin-campo"><span>Se compra por</span>
          <select formControlName="unidadCompra">@for (u of d().unidades; track u.codigo) { <option [value]="u.codigo">{{ u.nombre }} ({{ u.abreviatura }})</option> }</select>
        </label>
        <label class="admin-campo"><span>Se usa en</span>
          <select formControlName="unidadProduccion">@for (u of bases(); track u.codigo) { <option [value]="u.codigo">{{ u.nombre }} ({{ u.abreviatura }})</option> }</select>
        </label>
        @if (factorFijo() !== null) {
          <p class="admin-nota admin-ancho" role="status">1 {{ abrev(v().unidadCompra) }} = {{ numero(factorFijo()) }} {{ abrev(v().unidadProduccion) }}</p>
        } @else {
          <label class="admin-campo"><span>Cuántos {{ abrev(v().unidadProduccion) }} trae 1 {{ abrev(v().unidadCompra) }}</span>
            <input type="text" inputmode="decimal" autocomplete="off" formControlName="factor" />
          </label>
        }
        <label class="admin-campo"><span>Mínimo en bodega ({{ abrev(v().unidadProduccion) }})</span>
          <input type="text" inputmode="decimal" autocomplete="off" formControlName="minimo" />
        </label>
        <label class="admin-casilla"><input type="checkbox" formControlName="perecible" /> Perecible</label>
        @if (v().perecible) {
          <label class="admin-campo"><span>Días de vida útil (opcional)</span>
            <input type="text" inputmode="numeric" autocomplete="off" formControlName="diasVida" />
          </label>
        }
        <label class="admin-campo"><span>Método de costeo</span>
          <select formControlName="metodo">
            @for (x of metodos(); track x.sigla) { <option [value]="x.sigla">{{ x.nombre }} ({{ x.sigla }})</option> }
          </select>
        </label>
        @if (m()) { <label class="admin-casilla"><input type="checkbox" formControlName="activo" /> Activo</label> }
      </div>
      @if (v().perecible) { <p class="admin-nota">Lo que se echa a perder sale primero por lo que caduca antes o por lo que entró antes: así no se queda guardado hasta dañarse.</p> }
      @if (api.error()) { <p class="admin-error" role="alert">{{ api.error() }}</p> }
      <div class="admin-acciones">
        <button class="cuenta-pedido-otra admin-guardar" type="submit" [attr.aria-disabled]="api.trabajando() || null">{{ api.trabajando() ? 'Guardando…' : 'Guardar' }}</button>
        <button class="admin-ver-mov" type="button" (click)="cerrar.emit()">Cancelar</button>
      </div>
    </form>
  `,
})
export class MaterialForm implements OnInit {
  readonly d = input.required<DatosInsumos>();
  readonly m = input<Material | null>(null);
  readonly guardado = output<Material>();
  readonly cerrar = output();

  protected readonly api = new Llamada();
  protected readonly form = new FormGroup({
    nombre: texto(), tipo: texto(), iva: texto(), unidadCompra: texto(), unidadProduccion: texto(), factor: texto(),
    minimo: texto('0'), perecible: new FormControl(false, { nonNullable: true }), diasVida: texto(), metodo: texto('FIFO'),
    activo: new FormControl(true, { nonNullable: true }),
  });
  protected readonly v = signal(this.form.getRawValue());
  protected readonly bases = computed(() => this.d().unidades.filter((u) => !u.baseCodigo));
  protected readonly factorFijo = computed(() => factorSolo(this.d().unidades, this.v().unidadCompra, this.v().unidadProduccion));
  protected readonly metodos = computed(() => this.d().metodos.filter((x) => !this.v().perecible || PERECIBLE.includes(x.sigla)));
  protected readonly numero = numero;
  private readonly avisos = inject(AvisosService);
  private readonly destroy = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly nombre = viewChild.required<ElementRef<HTMLElement>>('nombre');

  ngOnInit(): void {
    const m = this.m();
    const d = this.d();
    this.form.setValue(m ? {
      nombre: m.nombre, tipo: m.tipo, iva: m.iva, unidadCompra: m.unidadCompra, unidadProduccion: m.unidadProduccion,
      factor: String(Number(m.factor)), minimo: String(Number(m.minimo)), perecible: m.perecible,
      diasVida: m.diasVida ? String(m.diasVida) : '', metodo: m.metodo, activo: m.activo,
    } : {
      nombre: '', tipo: d.tipos[0]?.codigo ?? '', iva: d.tarifas[0]?.codigo ?? '', unidadCompra: this.bases()[0]?.codigo ?? '',
      unidadProduccion: this.bases()[0]?.codigo ?? '', factor: '', minimo: '0', perecible: false, diasVida: '', metodo: 'FIFO', activo: true,
    });
    this.v.set(this.form.getRawValue());
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroy)).subscribe(() => {
      // Un perecible con LIFO o PROM pasa a FIFO.
      const x = this.form.getRawValue();
      if (x.perecible && !PERECIBLE.includes(x.metodo)) this.form.controls.metodo.setValue('FIFO');
      this.v.set(this.form.getRawValue());
    });
    enfocarLuego(this.injector, () => this.nombre());
  }

  protected abrev(codigo: string): string {
    return this.d().unidades.find((u) => u.codigo === codigo)?.abreviatura ?? '';
  }

  protected async guardar(): Promise<void> {
    if (this.api.trabajando()) return;
    const x = limpios(this.form.getRawValue());
    if (!x.nombre) { this.api.error.set('Escribe el nombre del material.'); this.nombre().nativeElement.focus(); return; }
    if (this.factorFijo() === null && !(aNumero(x.factor) > 0)) {
      this.api.error.set('Esas unidades no se convierten solas: escribe cuántas de producción trae una de compra (mayor que 0).');
      return;
    }
    if (!(aNumero(x.minimo) >= 0)) { this.api.error.set('El mínimo es un número desde 0.'); return; }
    const cuerpo = {
      ...x, factor: this.factorFijo() === null ? String(aNumero(x.factor)) : '', minimo: String(aNumero(x.minimo)),
      diasVida: x.perecible ? x.diasVida : '',
    };
    const m = this.m();
    const hecho = await this.api.hacer<Material>(m ? `/admin/materiales/${m.codigo}` : '/admin/materiales', m ? 'PUT' : 'POST', cuerpo);
    if (!hecho) return;
    this.guardado.emit(hecho.datos);
    this.avisos.avisar(m ? `Guardaste ${hecho.datos.nombre}.` : `Creaste el material ${hecho.datos.nombre}.`);
  }
}

@Component({
  selector: 'li[app-insumo]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MaterialForm],
  host: { class: 'admin-material' },
  template: `
    <div class="admin-material-cabeza">
      <h3 class="admin-proveedor-nombre">{{ m().nombre }}</h3>
      <span class="admin-estado">{{ m().metodo }}</span>
      @if (!m().activo) { <span class="admin-agotado">Inactivo</span> }
      @if (m().bajoMinimo && m().activo) { <span class="admin-estado is-abierto">Bajo el mínimo</span> }
    </div>
    <p class="admin-material-datos">
      {{ m().tipoNombre }} · se compra por {{ m().compra }}{{ m().compra === m().produccion ? '' : ' (1 ' + m().compra + ' = ' + numero(m().factor) + ' ' + m().produccion + ')' }}
      · IVA {{ numero(m().ivaPorcentaje) }} %
      <br />Hay {{ numero(m().existencia) }} {{ m().produccion }} · mínimo {{ numero(m().minimo) }} {{ m().produccion }}{{ m().perecible ? ' · perecible' + (m().diasVida ? ', ' + m().diasVida + ' días' : '') : '' }}
      {{ m().enRecetas ? ' · en ' + m().enRecetas + (m().enRecetas === 1 ? ' receta' : ' recetas') : '' }}
    </p>
    @if (editando()) {
      <app-material-form [d]="d()" [m]="m()" (guardado)="guardado($event)" (cerrar)="cerrar()" />
    } @else {
      <button #editar class="admin-ver-mov" type="button" [attr.aria-label]="'Editar ' + m().nombre" (click)="editando.set(true)">Editar</button>
    }
  `,
})
export class InsumoItem {
  readonly m = input.required<Material>();
  readonly d = input.required<DatosInsumos>();
  readonly cambio = output<Material>();

  protected readonly editando = signal(false);
  protected readonly numero = numero;
  private readonly editar = viewChild<ElementRef<HTMLElement>>('editar');
  private readonly injector = inject(Injector);

  protected cerrar(): void {
    this.editando.set(false);
    enfocarLuego(this.injector, () => this.editar());
  }

  protected guardado(m: Material): void {
    this.cambio.emit(m);
    this.cerrar();
  }
}

// El método de costeo para todo un tipo de material.
@Component({
  selector: 'app-metodo-por-tipo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  template: `
    <form class="admin-formulario" [formGroup]="form" (ngSubmit)="aplicar()" (change)="api.error.set(''); hecho.set('')" novalidate
          aria-labelledby="admin-metodo-tipo">
      <h3 id="admin-metodo-tipo" class="admin-subtitulo">Método de costeo por tipo de material</h3>
      <div class="admin-campos">
        <label class="admin-campo"><span>Tipo</span>
          <select formControlName="tipo">@for (t of d().tipos; track t.codigo) { <option [value]="t.codigo">{{ t.nombre }}</option> }</select>
        </label>
        <label class="admin-campo"><span>Método</span>
          <select formControlName="metodo">@for (x of d().metodos; track x.sigla) { <option [value]="x.sigla">{{ x.nombre }} ({{ x.sigla }})</option> }</select>
        </label>
        <button class="cuenta-pedido-otra admin-guardar" type="submit" [attr.aria-disabled]="api.trabajando() || null">Aplicar a todo el tipo</button>
      </div>
      @if (hecho()) { <p class="admin-nota" role="status">{{ hecho() }}</p> }
      @if (api.error()) { <p class="admin-error" role="alert">{{ api.error() }}</p> }
    </form>
  `,
})
export class MetodoPorTipo implements OnInit {
  readonly d = input.required<DatosInsumos>();
  readonly aplicado = output();

  protected readonly api = new Llamada();
  protected readonly form = new FormGroup({ tipo: texto(), metodo: texto('FIFO') });
  protected readonly hecho = signal('');

  ngOnInit(): void {
    this.form.controls.tipo.setValue(this.d().tipos[0]?.codigo ?? '');
  }

  protected async aplicar(): Promise<void> {
    const v = this.form.getRawValue();
    const r = await this.api.hacer<{ cambiados: number; omitidos: string[] }>('/admin/materiales/metodo', 'POST', v);
    if (!r) return;
    const tipo = this.d().tipos.find((t) => t.codigo === v.tipo)?.nombre;
    const omitidos = r.datos.omitidos.length ? ` Los perecibles se quedaron como estaban (${r.datos.omitidos.join(', ')}): lo que se echa a perder solo sale por lo que caduca antes o por lo que entró antes.` : '';
    this.hecho.set(`${r.datos.cambiados} ${r.datos.cambiados === 1 ? 'material' : 'materiales'} de ${tipo} pasaron a ${v.metodo}.${omitidos}`);
    this.aplicado.emit();
  }
}

// Una unidad de compra nueva (por ejemplo, "Bulto de 25 kg": base g, contiene 25000).
@Component({
  selector: 'app-unidad-nueva',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  template: `
    <form class="admin-formulario" [formGroup]="form" (ngSubmit)="crear()" (input)="api.error.set('')" novalidate aria-labelledby="admin-unidad-nueva">
      <h3 id="admin-unidad-nueva" class="admin-subtitulo">Nueva unidad de compra</h3>
      <div class="admin-campos">
        <label class="admin-campo"><span>Nombre</span><input type="text" autocomplete="off" formControlName="nombre" placeholder="Bulto de 25 kg" /></label>
        <label class="admin-campo"><span>Abreviatura</span><input type="text" autocomplete="off" formControlName="abreviatura" placeholder="bul25" /></label>
        <label class="admin-campo"><span>Se mide en</span>
          <select formControlName="base"><option value="g">g</option><option value="ml">ml</option><option value="u">u</option></select>
        </label>
        <label class="admin-campo"><span>Cuánto trae una</span><input type="text" inputmode="decimal" autocomplete="off" formControlName="contenido" /></label>
        <button class="cuenta-pedido-otra admin-guardar" type="submit" [attr.aria-disabled]="api.trabajando() || null">Crear unidad</button>
      </div>
      @if (api.error()) { <p class="admin-error" role="alert">{{ api.error() }}</p> }
    </form>
  `,
})
export class UnidadNueva {
  readonly creada = output<Unidad>();
  protected readonly api = new Llamada();
  protected readonly form = new FormGroup({ nombre: texto(), abreviatura: texto(), base: texto('g'), contenido: texto() });
  private readonly avisos = inject(AvisosService);

  protected async crear(): Promise<void> {
    const v = limpios(this.form.getRawValue());
    if (!(aNumero(v.contenido) > 1)) { this.api.error.set('Escribe cuánto trae una (mayor que 1).'); return; }
    const r = await this.api.hacer<Unidad>('/admin/unidades', 'POST', { ...v, contenido: String(aNumero(v.contenido)) });
    if (!r) return;
    this.form.reset({ nombre: '', abreviatura: '', base: 'g', contenido: '' });
    this.creada.emit(r.datos);
    this.avisos.avisar(`Creaste la unidad ${r.datos.nombre}.`);
  }
}

@Component({
  selector: 'app-admin-insumos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Seccion, MaterialForm, InsumoItem, MetodoPorTipo, UnidadNueva],
  template: `
    <app-seccion id="admin-insumos" titulo="Insumos" que="los materiales" [carga]="carga">
      @if (carga.datos(); as d) {
        <p class="admin-nota">Cada material se compra en una unidad (saco, paca, litro…) y se usa al hornear en gramos, mililitros o unidades. El método de costeo dice qué compra se gasta primero (y a qué costo).</p>
        @if (nuevo()) {
          <app-material-form [d]="d" (guardado)="creado($event)" (cerrar)="cerrar()" />
        } @else {
          <button #boton class="cuenta-pedido-otra admin-guardar" type="button" (click)="nuevo.set(true)">Nuevo material</button>
        }
        <ul class="admin-materiales">
          @for (m of d.materiales; track m.codigo) { <li app-insumo [m]="m" [d]="d" (cambio)="reemplazar($event)"></li> }
        </ul>
        <!-- Lo que se usa poco va plegado: así Nuevo material es lo único a la vista. -->
        <details class="admin-mas">
          <summary>Más opciones: método de costeo por tipo y unidades nuevas</summary>
          <app-metodo-por-tipo [d]="d" (aplicado)="carga.refrescar(true)" />
          <app-unidad-nueva (creada)="unidad($event)" />
        </details>
      }
    </app-seccion>
  `,
})
export class InsumosAdmin {
  protected readonly carga = cargar<DatosInsumos>('/admin/materiales');
  protected readonly nuevo = signal(false);
  private readonly boton = viewChild<ElementRef<HTMLElement>>('boton');
  private readonly injector = inject(Injector);

  protected cerrar(): void {
    this.nuevo.set(false);
    enfocarLuego(this.injector, () => this.boton());
  }

  protected creado(m: Material): void {
    const d = this.carga.datos()!;
    this.carga.ponerDatos({ ...d, materiales: [...d.materiales, m].sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre, 'es')) });
    this.cerrar();
  }

  protected reemplazar(m: Material): void {
    const d = this.carga.datos()!;
    this.carga.ponerDatos({ ...d, materiales: d.materiales.map((x) => (x.codigo === m.codigo ? m : x)) });
  }

  protected unidad(u: Unidad): void {
    const d = this.carga.datos()!;
    this.carga.ponerDatos({ ...d, unidades: [...d.unidades, u] });
  }
}
