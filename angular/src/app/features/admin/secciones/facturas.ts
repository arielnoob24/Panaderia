import { ChangeDetectionStrategy, Component, ElementRef, Injector, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { dinero } from '../../../core/catalogo/producto';
import { marcaBonita } from '../../../core/pedido/pedido';
import { AvisosService } from '../../../core/avisos.service';
import { Llamada, cargar, enfocarLuego } from '../comun/admin';
import { Seccion } from '../comun/seccion';
import { Confirma } from '../comun/confirma';

// ---- Panel, Facturas y clientes ---------------------------------------------------------
// Como frontend/src/admin/Facturas.jsx: las últimas 100 facturas, la más
// nueva arriba, y debajo los clientes con lo facturado (las anuladas no
// cuentan). Anular no se deshace y la base crea sola el asiento contrario de
// la venta, así que pide confirmar.

interface Factura { codigo: string; numero: string; anulada: boolean; cliente: string; ident: string; pedido: string; total: number; fecha: string; }
interface DatosFacturas {
  facturas: Factura[];
  clientes: { codigo: string; nombre: string; tipo: string; ident: string; correo?: string; telefono?: string; facturas: number; facturado: number }[];
}

@Component({
  selector: 'li[app-factura]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Confirma],
  host: { class: 'admin-material' },
  template: `
    <div class="admin-material-cabeza">
      <h4 class="admin-proveedor-nombre">Factura {{ f().numero }}</h4>
      @if (f().anulada) { <span class="admin-agotado">Anulada</span> }
    </div>
    <p class="admin-material-datos">
      {{ f().cliente }} · {{ f().ident }}<br />
      Pedido {{ f().pedido }} · {{ dinero(+f().total) }} · <span class="admin-fecha">{{ fecha() }}</span>
    </p>
    @if (!f().anulada) {
      <div class="admin-acciones">
        <button #anular class="admin-cancelar" type="button" [attr.aria-disabled]="api.trabajando() || null"
                [attr.aria-label]="'Anular la factura ' + f().numero" (click)="armar()">Anular</button>
      </div>
    }
    @if (pregunta()) {
      <app-confirma [etiqueta]="'Confirmar la anulación de la factura ' + f().numero" [peligro]="true" no="No, dejarla"
                    [texto]="'¿Anular la factura ' + f().numero + '? No se puede deshacer y queda el asiento contrario de la venta.'"
                    si="Sí, anular" [trabajando]="api.trabajando()" (confirmar)="anularla()" (dejar)="dejar($event)" />
    }
    @if (api.error()) { <p class="admin-error" role="alert">{{ api.error() }}</p> }
  `,
})
export class FacturaItem {
  readonly f = input.required<Factura>();
  readonly cambio = output<Factura>();

  protected readonly api = new Llamada();
  protected readonly pregunta = signal(false);
  protected readonly fecha = computed(() => marcaBonita(new Date(this.f().fecha)));
  protected readonly dinero = dinero;
  private readonly avisos = inject(AvisosService);
  private readonly injector = inject(Injector);
  private readonly anular = viewChild<ElementRef<HTMLElement>>('anular');

  protected armar(): void {
    if (this.api.trabajando()) return;
    this.pregunta.set(true);
    this.avisos.avisar(`¿Anular la factura ${this.f().numero}? Pulsa «Sí» para confirmar o Escape para dejarla.`);
  }

  protected dejar(volver: boolean): void {
    this.pregunta.set(false);
    if (volver) enfocarLuego(this.injector, () => this.anular());
  }

  protected async anularla(): Promise<void> {
    if (this.api.trabajando()) return;
    this.pregunta.set(false);
    const hecho = await this.api.hacer<Factura>(`/admin/facturas/${this.f().codigo}/anular`, 'POST', {});
    if (!hecho) return;
    this.cambio.emit(hecho.datos);
    this.avisos.avisar(`Anulaste la factura ${this.f().numero}.`);
  }
}

@Component({
  selector: 'app-admin-facturas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Seccion, FacturaItem],
  template: `
    <app-seccion id="admin-facturas" titulo="Facturas" que="las facturas" [carga]="carga">
      @if (carga.datos(); as d) {
        <h3 class="admin-subtitulo">Últimas facturas</h3>
        @if (d.facturas.length) {
          <ul class="admin-materiales">
            @for (f of d.facturas; track f.codigo) { <li app-factura [f]="f" (cambio)="reemplazar($event)"></li> }
          </ul>
        } @else {
          <p class="admin-vacio">Todavía no hay facturas.</p>
        }
        <h3 class="admin-subtitulo">Clientes</h3>
        <ul class="admin-materiales">
          @for (c of d.clientes; track c.codigo) {
            <li class="admin-material">
              <h4 class="admin-proveedor-nombre">{{ c.nombre }}</h4>
              <p class="admin-material-datos">
                {{ c.tipo }} {{ c.ident }}{{ c.correo ? ' · ' + c.correo : '' }}{{ c.telefono ? ' · ' + c.telefono : '' }}<br />
                {{ c.facturas }} {{ c.facturas === 1 ? 'factura vigente' : 'facturas vigentes' }} · {{ dinero(+c.facturado) }} facturados
              </p>
            </li>
          }
        </ul>
      }
    </app-seccion>
  `,
})
export class FacturasAdmin {
  protected readonly carga = cargar<DatosFacturas>('/admin/facturas');
  protected readonly dinero = dinero;

  protected reemplazar(f: Factura): void {
    const d = this.carga.datos()!;
    this.carga.ponerDatos({ ...d, facturas: d.facturas.map((x) => (x.codigo === f.codigo ? f : x)) });
  }
}
