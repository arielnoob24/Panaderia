import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { dinero } from '../../../core/catalogo/producto';
import { marcaBonita } from '../../../core/pedido/pedido';
import { AvisosService } from '../../../core/avisos.service';
import { Llamada, cargar, numero } from '../comun/admin';
import { LineaReceta, consumoDeTanda, cant, documentoClaro, numeroDe } from '../comun/inventario';
import { Seccion } from '../comun/seccion';

// ---- Panel, Producción: las tandas que se hornean -----------------------------------------
// Como frontend/src/admin/Produccion.jsx. Quien hornea registra lo que ya
// hizo: qué producto, en qué tamaño y cuántas unidades. La base descuenta de
// los lotes lo que pide la receta; si algún material no alcanza no se guarda
// nada y el mensaje dice cuál falta. Antes de registrar, el formulario
// enseña lo que la tanda sacaría de cada material, lo que no alcanza y lo
// que quedaría bajo el mínimo (el inventario se descuenta al producir, no al
// vender). Una tanda producida ya no se anula. El costo solo lo ve quien
// tiene reportes.ver.

interface DatosProduccion {
  costos: boolean;
  productos: { producto: string; tamano: string; nombre: string; receta: LineaReceta[] }[];
  ordenes: { codigo: string; producto: string; tamano: string; hizo: string; fecha: string; cantidad: number; estado: string; costoTotal: number | null }[];
}

const enteroBueno = (t: string) => /^\d{1,4}$/.test(t.trim()) && Number(t) >= 1;
interface Hecha { codigo: string; costoTotal?: number | null; bajoMinimo?: { nombre: string; hay: number; minimo: number; unidad: string }[]; }

@Component({
  selector: 'app-registrar-tanda',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  template: `
    <form class="admin-formulario" [formGroup]="form" (ngSubmit)="registrar()" (input)="api.error.set('')" (change)="api.error.set('')"
          novalidate aria-labelledby="admin-registrar-tanda">
      <h3 id="admin-registrar-tanda" class="admin-subtitulo">Registrar una tanda</h3>
      <p class="admin-nota">Solo salen los productos que tienen receta: si falta un pan, créale su receta en Recetas. Las bebidas de reventa salen porque su receta es la misma bebida que se compró.</p>
      <div class="admin-campos">
        <label class="admin-campo admin-ancho"><span>Producto</span>
          <select formControlName="clave">
            @for (p of productos(); track p.producto + '|' + p.tamano) { <option [value]="p.producto + '|' + p.tamano">{{ p.nombre }}</option> }
          </select>
        </label>
        <label class="admin-campo"><span>Unidades que salieron</span>
          <input #cantidad type="text" inputmode="numeric" autocomplete="off" formControlName="cantidad"
                 [attr.aria-describedby]="api.error() ? 'admin-error-tanda' : null"
                 [attr.aria-invalid]="(api.error() && !esEntero(form.controls.cantidad.value)) || null" />
        </label>
      </div>
      @if (consumo().length) {
        <ul class="admin-lista admin-consumo" aria-label="Lo que sacaría de la bodega">
          @for (c of consumo(); track c.material) {
            <li>
              <span>{{ c.nombre }}<small>saca {{ cant(c.necesita, c.unidad) }} · hay {{ cant(c.hay, c.unidad) }}</small></span>
              @if (c.falta > 0) {
                <span class="admin-estado is-cancelado">Faltan {{ cant(c.falta, c.unidad) }}</span>
              } @else if (c.bajoMinimo) {
                <span class="admin-estado is-abierto">Queda bajo el mínimo</span>
              }
            </li>
          }
        </ul>
        @if (noAlcanza()) {
          <p class="admin-nota" role="status">No alcanza: con lo que hay no se puede registrar esta tanda.</p>
        } @else if (bajos()) {
          <p class="admin-nota" role="status">Se puede, pero {{ bajos() === 1 ? 'un material queda' : bajos() + ' materiales quedan' }} bajo el mínimo: toca comprar.</p>
        }
      }
      @if (api.error()) { <p id="admin-error-tanda" class="admin-error" role="alert">{{ api.error() }}</p> }
      <div class="admin-acciones">
        <button class="cuenta-pedido-otra admin-guardar" type="submit" [attr.aria-disabled]="api.trabajando() || null">{{ api.trabajando() ? 'Registrando…' : 'Registrar tanda' }}</button>
      </div>
      @if (resultado()) { <p class="admin-nota" role="status">{{ resultado() }}</p> }
    </form>
  `,
})
export class RegistrarTanda implements OnInit {
  readonly productos = input.required<DatosProduccion['productos']>();
  readonly registrada = output();

  protected readonly api = new Llamada();
  protected readonly form = new FormGroup({
    clave: new FormControl('', { nonNullable: true }),
    cantidad: new FormControl('', { nonNullable: true }),
  });
  protected readonly esEntero = (t: string) => /^\d{1,4}$/.test(t.trim());
  protected readonly numero = numero;
  protected readonly cant = cant;
  protected readonly resultado = signal('');
  private readonly valores = signal({ clave: '', cantidad: '' });
  protected readonly consumo = computed(() => {
    const v = this.valores();
    const p = this.productos().find((x) => `${x.producto}|${x.tamano}` === v.clave);
    // Sin una cantidad válida no hay nada que mostrar (ni avisos de mínimo).
    return p?.receta && enteroBueno(v.cantidad) ? consumoDeTanda(p.receta, Number(v.cantidad)) : [];
  });
  protected readonly noAlcanza = computed(() => this.consumo().some((c) => c.falta > 0));
  protected readonly bajos = computed(() => this.consumo().filter((c) => c.bajoMinimo).length);
  private readonly avisos = inject(AvisosService);
  private readonly cantidad = viewChild.required<ElementRef<HTMLElement>>('cantidad');
  private readonly destroy = inject(DestroyRef);

  ngOnInit(): void {
    const p = this.productos()[0];
    this.form.controls.clave.setValue(`${p.producto}|${p.tamano}`);
    this.valores.set(this.form.getRawValue());
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroy)).subscribe(() => {
      this.valores.set(this.form.getRawValue());
      this.resultado.set('');
    });
  }

  protected async registrar(): Promise<void> {
    if (this.api.trabajando()) return;
    const { clave, cantidad } = this.form.getRawValue();
    if (!enteroBueno(cantidad)) {
      this.api.error.set('Pon cuántas unidades salieron: un número entero de 1 a 9999.');
      this.cantidad().nativeElement.focus();
      return;
    }
    const [producto, tamano] = clave.split('|');
    const hecho = await this.api.hacer<Hecha>('/admin/produccion', 'POST', { producto, tamano, cantidad: Number(cantidad) });
    if (!hecho) {
      this.cantidad().nativeElement.focus();
      return;
    }
    const nombre = this.productos().find((p) => p.producto === producto && p.tamano === tamano)?.nombre;
    const d = hecho.datos;
    const bajos = d.bajoMinimo?.length ? ` Bajo el mínimo: ${d.bajoMinimo.map((b) => `${b.nombre} (${numero(b.hay)} de ${numero(b.minimo)} ${b.unidad})`).join(', ')}.` : '';
    const costo = d.costoTotal !== null && d.costoTotal !== undefined ? ` Costó ${dinero(+d.costoTotal)}.` : '';
    this.avisos.avisar(`Registraste ${cantidad.trim()} de ${nombre}.${costo}${bajos}`);
    this.form.controls.cantidad.setValue('');
    this.resultado.set(`Registraste ${cantidad.trim()} de ${nombre} (${d.codigo}).${costo}${bajos}`);
    this.registrada.emit();
  }
}

@Component({
  selector: 'app-admin-produccion',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Seccion, RegistrarTanda],
  template: `
    <app-seccion id="admin-produccion" titulo="Producción" que="la producción" [carga]="carga">
      @if (carga.datos(); as d) {
        <p class="admin-nota">Al registrar una tanda se descuentan de la bodega los materiales de su receta. Una tanda registrada ya no se anula.</p>
        @if (d.productos.length) {
          <app-registrar-tanda [productos]="d.productos" (registrada)="carga.refrescar()" />
        } @else {
          <p class="admin-vacio">Ningún producto tiene receta todavía.</p>
        }
        <h3 class="admin-subtitulo">Últimas tandas</h3>
        @if (d.ordenes.length) {
          <ul class="admin-lista admin-tandas">
            @for (o of d.ordenes; track o.codigo) {
              <li>
                <span>{{ o.producto }}{{ o.tamano === 'Único' ? '' : ' ' + o.tamano }}
                  <small><span [title]="o.codigo">{{ documentoClaro(o.codigo) }}</span> · {{ o.hizo }} · {{ marca(o.fecha) }}{{ d.costos && o.costoTotal !== null ? ' · costó ' + dinero(+o.costoTotal) : '' }}</small>
                </span>
                <strong>{{ o.cantidad }} u · {{ o.estado }}</strong>
              </li>
            }
          </ul>
        } @else {
          <p class="admin-vacio">Todavía no se ha registrado ninguna tanda.</p>
        }
      }
    </app-seccion>
  `,
})
export class ProduccionAdmin {
  protected readonly documentoClaro = documentoClaro;
  protected readonly numeroDe = numeroDe;
  protected readonly carga = cargar<DatosProduccion>('/admin/produccion');
  protected readonly dinero = dinero;
  protected readonly marca = (f: string) => marcaBonita(new Date(f));
}
