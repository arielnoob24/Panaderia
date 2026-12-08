import { ChangeDetectionStrategy, Component, ElementRef, Injector, OnInit, afterNextRender, computed, inject, input, output, viewChild } from '@angular/core';
import { FormControl, FormGroup, FormRecord, ReactiveFormsModule } from '@angular/forms';
import { marcaBonita } from '../../../core/pedido/pedido';
import { AvisosService } from '../../../core/avisos.service';
import { Llamada, aNumero, cargar, dia, numero } from '../comun/admin';
import { cant, documentoClaro, numeroDe } from '../comun/inventario';
import { Seccion } from '../comun/seccion';
import { limpiarLinea } from '../../../shared/formularios/validadores';

// ---- Panel, Bodega: recibir lo que compró el local -----------------------------------------
// Como frontend/src/admin/Bodega.jsx. Último paso del flujo de compras: cada
// orden aprobada deja una recepción pendiente y aquí se pone cuánto llegó de
// cada material (ya viene escrito lo que falta, el caso común) y, si es
// perecible, hasta cuándo dura (si no, la base usa los días de vida útil).
// Cada línea se vuelve un lote. Si llega menos, o se espera el resto (queda
// otra recepción pendiente para lo que falta) o se dice por qué no llegó. Al
// confirmar, la base hace el asiento y la orden de pago de lo recibido. Sin
// precios: quien recibe no los ve.

interface Recepcion {
  codigo: string; orden: string; proveedor: string; entrega: string;
  lineas: { codigo: string; nombre: string; unidad: string; pedido: number; falta: number; perecible: boolean; diasVida?: number }[];
}
interface Recibida {
  codigo: string; orden: string; proveedor: string; fecha: string; observacion?: string;
  lotes: { nombre: string; cantidad: number; unidad: string }[];
}
interface DatosBodega { pendientes: Recepcion[]; recibidas: Recibida[]; }

@Component({
  selector: 'li[app-por-recibir]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  host: { class: 'admin-material' },
  template: `
    <form [formGroup]="form" (ngSubmit)="recibir()" (input)="api.error.set('')" novalidate
          [attr.aria-label]="'Recibir la orden ' + numeroDe(r().orden) + ' de ' + r().proveedor">
      <div class="admin-material-cabeza">
        <h4 class="admin-proveedor-nombre">{{ r().proveedor }}</h4>
        <span class="admin-estado is-abierto">Por recibir</span>
      </div>
      <p class="admin-material-datos"><span [title]="r().orden">{{ documentoClaro(r().orden) }}</span> · se espera el {{ dia(r().entrega) }}</p>
      <div class="admin-lineas-recibir">
        @for (l of r().lineas; track l.codigo) {
          <div class="admin-campos admin-linea-recibir">
            <label class="admin-campo"><span>{{ l.nombre }}<small>pedido {{ cant(l.pedido, l.unidad) }}, falta {{ numero(l.falta) }}</small></span>
              <span class="admin-precio-caja">
                <input type="text" inputmode="decimal" [formControl]="form.controls.cantidades.controls[l.codigo]"
                       [attr.aria-label]="'Cuánto llegó de ' + l.nombre + ' en ' + l.unidad"
                       [attr.aria-describedby]="api.error() ? idError() : null" />
                <span aria-hidden="true">{{ l.unidad }}</span>
              </span>
            </label>
            @if (l.perecible) {
              <label class="admin-campo"><span>Caduca{{ l.diasVida ? ' (si no, ' + l.diasVida + ' días)' : '' }}<span class="sr-only"> {{ l.nombre }}</span></span>
                <input type="date" [formControl]="form.controls.caducidades.controls[l.codigo]" />
              </label>
            }
          </div>
        }
      </div>
      @if (corto()) {
        <label class="admin-casilla">
          <input type="checkbox" formControlName="esperar" /> Esperar el resto: lo que falta queda pendiente<span class="sr-only"> de la orden {{ numeroDe(r().orden) }}</span>
        </label>
      }
      <label class="admin-campo admin-ancho">
        <span>{{ pideMotivo() ? 'Motivo: llegó menos de lo pedido' : 'Observación (opcional)' }}</span>
        <input type="text" autocomplete="off" formControlName="motivo"
               [attr.aria-invalid]="(pideMotivo() && !form.controls.motivo.value.trim() && api.error()) || null" />
      </label>
      @if (api.error()) { <p [id]="idError()" class="admin-error" role="alert">{{ api.error() }}</p> }
      <div class="admin-acciones">
        <button class="cuenta-pedido-otra admin-guardar" type="submit" [attr.aria-disabled]="api.trabajando() || null"
                [attr.aria-label]="'Confirmar la recepción de la orden ' + numeroDe(r().orden)">{{ api.trabajando() ? 'Guardando…' : 'Confirmar recepción' }}</button>
      </div>
    </form>
  `,
})
export class PorRecibir implements OnInit {
  protected readonly documentoClaro = documentoClaro;
  protected readonly numeroDe = numeroDe;
  readonly r = input.required<Recepcion>();
  readonly recibida = output();

  protected readonly api = new Llamada();
  protected readonly form = new FormGroup({
    cantidades: new FormRecord<FormControl<string>>({}),
    caducidades: new FormRecord<FormControl<string>>({}),
    motivo: new FormControl('', { nonNullable: true }),
    esperar: new FormControl(true, { nonNullable: true }),
  });
  protected readonly idError = computed(() => `admin-error-${this.r().codigo}`);
  protected readonly dia = dia;
  protected readonly numero = numero;
  protected readonly cant = cant;
  private readonly avisos = inject(AvisosService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  ngOnInit(): void {
    for (const l of this.r().lineas) {
      this.form.controls.cantidades.addControl(l.codigo, new FormControl(String(Number(l.falta)), { nonNullable: true }));
      this.form.controls.caducidades.addControl(l.codigo, new FormControl('', { nonNullable: true }));
    }
  }

  // Si de algo llegó menos de lo que falta, el motivo es obligatorio (lo pide la base).
  protected corto(): boolean {
    const c = this.form.controls.cantidades.controls;
    return this.r().lineas.some((l) => aNumero(c[l.codigo]?.value || '0') < Number(l.falta));
  }

  // El motivo hace falta si llegó menos y no se espera el resto.
  protected pideMotivo(): boolean {
    return this.corto() && !this.form.controls.esperar.value;
  }

  protected async recibir(): Promise<void> {
    const v = this.form.getRawValue();
    const r = this.r();
    const esperar = this.corto() && v.esperar;
    const hecho = await this.api.hacer<{ pendiente: string | null }>(`/admin/recepciones/${r.codigo}`, 'POST', {
      observacion: limpiarLinea(v.motivo),
      esperarResto: esperar,
      lineas: r.lineas.map((l) => ({
        material: l.codigo,
        cantidad: (v.cantidades[l.codigo] ?? '0').trim().replace(',', '.') || '0',
        caducidad: v.caducidades[l.codigo] || '',
      })),
    });
    if (!hecho) {
      if (this.api.error()) this.host.nativeElement.querySelector('input')?.focus();
      return;
    }
    this.avisos.avisar(`Recibiste la compra de ${r.proveedor} (orden ${numeroDe(r.orden)}).${hecho.datos.pendiente ? ' Lo que falta sigue pendiente.' : ''}`);
    this.recibida.emit();
  }
}

@Component({
  selector: 'app-admin-bodega',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Seccion, PorRecibir],
  template: `
    <app-seccion id="admin-bodega" titulo="Bodega" que="la bodega" [carga]="carga">
      @if (carga.datos(); as d) {
        <h3 class="admin-subtitulo">Por recibir</h3>
        @if (d.pendientes.length) {
          <ul class="admin-materiales">
            @for (r of d.pendientes; track r.codigo) { <li app-por-recibir [r]="r" (recibida)="recibida()"></li> }
          </ul>
        } @else {
          <p class="admin-vacio">No hay compras por recibir. Aparecen aquí cuando el dueño aprueba una orden de compra.</p>
        }
        <h3 class="admin-subtitulo">Recibido hace poco</h3>
        @if (d.recibidas.length) {
          <ul class="admin-lista admin-recibidas">
            @for (r of d.recibidas; track r.codigo) {
              <li>
                <span>{{ r.proveedor }} · <span [title]="r.orden">{{ documentoClaro(r.orden) }}</span>
                  <small>{{ lotes(r) }}</small>
                  @if (r.observacion) { <small>Motivo: {{ r.observacion }}</small> }
                </span>
                <strong>{{ marca(r.fecha) }}</strong>
              </li>
            }
          </ul>
        } @else {
          <p class="admin-vacio">Todavía no se ha recibido nada.</p>
        }
      }
    </app-seccion>
  `,
})
export class BodegaAdmin {
  protected readonly documentoClaro = documentoClaro;
  protected readonly numeroDe = numeroDe;
  protected readonly carga = cargar<DatosBodega>('/admin/recepciones');
  protected readonly marca = (f: string) => marcaBonita(new Date(f));
  protected readonly lotes = (r: Recibida) => r.lotes.map((l) => `${cant(l.cantidad, l.unidad)} de ${l.nombre}`).join(', ');
  private readonly seccion = viewChild.required(Seccion);
  private readonly injector = inject(Injector);

  // Lo recibido sale de la lista: se pide otra vez sin tapar la pantalla y
  // el foco va al título.
  protected async recibida(): Promise<void> {
    await this.carga.refrescar();
    afterNextRender(() => this.seccion().enfocar(), { injector: this.injector });
  }
}
