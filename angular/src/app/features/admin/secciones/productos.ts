import { ChangeDetectionStrategy, Component, ElementRef, OnInit, computed, inject, input, output } from '@angular/core';
import { FormControl, FormGroup, FormRecord, ReactiveFormsModule } from '@angular/forms';
import { AvisosService } from '../../../core/avisos.service';
import { Llamada, cargar } from '../comun/admin';
import { Seccion } from '../comun/seccion';

// ---- Panel, Productos: precio, agotado y recomendado -------------------------------------
// Como frontend/src/admin/Productos.jsx: cada producto con lo que se cambia a
// diario (si hay, si sale en "Recomendados" y el precio de cada tamaño, con
// IVA), y se guarda producto por producto. La tienda lee el catálogo con un
// minuto de memoria: un cambio tarda hasta eso en verse allá.
// Cada control lleva en su nombre de qué producto es ("Guardar Pan redondo"):
// con 17 filas iguales, el lector de pantalla no diría cuál es cuál.

interface ProductoAdmin {
  codigo: string;
  nombre: string;
  categoria: string;
  disponible: boolean;
  destacado: boolean;
  tamanos: { codigo: string; nombre: string; precio: number }[];
}

// "1,5" y "1.50" valen lo mismo. NaN si no es un precio de la tienda.
function aPrecio(texto: string): number {
  const t = String(texto).trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(t)) return NaN;
  const n = Number(t);
  return n > 0 && n < 1000 ? n : NaN;
}

@Component({
  selector: 'li[app-producto-admin]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  host: { class: 'admin-producto' },
  template: `
    <form [formGroup]="form" (ngSubmit)="guardar()" (input)="api.error.set('')" novalidate>
      <div class="admin-producto-cabeza">
        <strong>{{ p().nombre }}</strong>
        <span class="admin-producto-cat">{{ p().categoria }}</span>
        @if (!p().disponible) { <span class="admin-agotado">Agotado</span> }
      </div>
      <div class="admin-producto-campos">
        <label class="admin-casilla">
          <input type="checkbox" formControlName="disponible" /> Disponible<span class="sr-only">: {{ p().nombre }}</span>
        </label>
        <label class="admin-casilla">
          <input type="checkbox" formControlName="destacado" /> Recomendado<span class="sr-only">: {{ p().nombre }}</span>
        </label>
        <ng-container formGroupName="precios">
          @for (t of p().tamanos; track t.codigo) {
            <label class="admin-precio">
              <span>{{ t.nombre === 'Único' ? 'Precio' : 'Precio ' + t.nombre }}<span class="sr-only"> de {{ p().nombre }}</span></span>
              <span class="admin-precio-caja">
                <span aria-hidden="true">$</span>
                <input type="text" inputmode="decimal" [formControlName]="t.codigo"
                       [attr.aria-invalid]="malo(t.codigo) || null"
                       [attr.aria-describedby]="api.error() && malo(t.codigo) ? idError() : null" />
              </span>
            </label>
          }
        </ng-container>
        <button class="cuenta-pedido-otra admin-guardar" type="submit" [attr.aria-disabled]="apagado() || null"
                [attr.aria-label]="'Guardar ' + p().nombre">{{ api.trabajando() ? 'Guardando…' : 'Guardar' }}</button>
      </div>
      @if (api.error()) { <p [id]="idError()" class="admin-error" role="alert">{{ api.error() }}</p> }
    </form>
  `,
})
export class ProductoAdminItem implements OnInit {
  readonly p = input.required<ProductoAdmin>();
  readonly guardado = output<ProductoAdmin>();

  protected readonly api = new Llamada();
  protected readonly idError = computed(() => `admin-error-${this.p().codigo}`);
  protected form = new FormGroup({
    disponible: new FormControl(false, { nonNullable: true }),
    destacado: new FormControl(false, { nonNullable: true }),
    precios: new FormRecord<FormControl<string>>({}),
  });

  private readonly avisos = inject(AvisosService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  ngOnInit(): void {
    const p = this.p();
    this.form.patchValue({ disponible: p.disponible, destacado: p.destacado });
    for (const t of p.tamanos) this.form.controls.precios.addControl(t.codigo, new FormControl(Number(t.precio).toFixed(2), { nonNullable: true }));
  }

  private precio(codigo: string): number {
    return aPrecio(this.form.controls.precios.controls[codigo]?.value ?? '');
  }

  protected malo(codigo: string): boolean {
    return Number.isNaN(this.precio(codigo));
  }

  // Los tamaños cuyo precio cambió, y si hay algo que guardar.
  private cambiaron() {
    return this.p().tamanos.filter((t) => this.precio(t.codigo) !== Number(t.precio));
  }

  protected apagado(): boolean {
    const v = this.form.getRawValue();
    const sucio = v.disponible !== this.p().disponible || v.destacado !== this.p().destacado || this.cambiaron().length > 0;
    return !sucio || this.api.trabajando();
  }

  protected async guardar(): Promise<void> {
    if (this.apagado()) return;
    if (this.p().tamanos.some((t) => this.malo(t.codigo))) {
      this.api.error.set('El precio va entre 0,01 y 999,99, con hasta dos decimales.');
      this.host.nativeElement.querySelector<HTMLElement>('input[aria-invalid="true"]')?.focus();
      return;
    }
    const v = this.form.getRawValue();
    const precios = Object.fromEntries(this.cambiaron().map((t) => [t.codigo, this.precio(t.codigo)]));
    const hecho = await this.api.hacer<ProductoAdmin>(`/admin/productos/${this.p().codigo}`, 'PUT',
      { disponible: v.disponible, destacado: v.destacado, precios });
    if (!hecho) return;
    this.guardado.emit(hecho.datos);
    this.avisos.avisar(`Guardaste ${this.p().nombre}.`);
  }
}

@Component({
  selector: 'app-admin-productos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Seccion, ProductoAdminItem],
  template: `
    <app-seccion id="admin-productos" titulo="Productos" que="los productos" [carga]="carga">
      <p class="admin-nota">Un producto sin «Disponible» sale agotado en la tienda y no se puede pedir. Un cambio se ve en la tienda al abrir o recargar la página, a más tardar 20 segundos después de guardarlo (lo que tarda el navegador en volver a pedir el catálogo).</p>
      <ul class="admin-productos">
        @for (p of carga.datos() ?? []; track p.codigo) { <li app-producto-admin [p]="p" (guardado)="guardado($event)"></li> }
      </ul>
    </app-seccion>
  `,
})
export class ProductosAdmin {
  protected readonly carga = cargar<ProductoAdmin[]>('/admin/productos', 'productos');

  protected guardado(nuevo: ProductoAdmin): void {
    this.carga.ponerDatos((this.carga.datos() ?? []).map((p) => (p.codigo === nuevo.codigo ? nuevo : p)));
  }
}
