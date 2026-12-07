import { ChangeDetectionStrategy, Component, ElementRef, Injector, OnInit, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { dinero } from '../../../core/catalogo/producto';
import { marcaBonita } from '../../../core/pedido/pedido';
import { AvisosService } from '../../../core/avisos.service';
import { PanelService } from '../../../core/admin/panel.service';
import { Llamada, cargar, enfocarLuego } from '../comun/admin';
import { cant } from '../comun/inventario';
import { Seccion } from '../comun/seccion';
import { Confirma } from '../comun/confirma';
import { limpiarLinea } from '../../../shared/formularios/validadores';

// ---- Panel, Ajustes: corregir el inventario con lo que hay de verdad ---------------------------
// Como frontend/src/admin/Ajustes.jsx. Un faltante (se cayó, se dañó, caducó)
// o un sobrante de un lote. Lo reporta quien tiene inventario.reportar y lo
// aprueba otra persona con inventario.ajustar: la base no deja aprobar el
// propio. Aprobar cambia el lote y crea el asiento, así que pide confirmar.
// Las cantidades van en la unidad de producción del material.

interface Lote { codigo: string; material: string; saldo: number; unidad: string; caduca?: string; }
interface Ajuste {
  codigo: string; estado: string; motivo: string; hizo: string; fecha: string; autorizo?: string;
  lineas: { lote: string; material: string; cantidad: number; unidad: string; valor: number | null }[];
}
interface DatosAjustes { costos: boolean; lotes: Lote[]; ajustes: Ajuste[]; }

const cifras = new Intl.NumberFormat('es-EC', { maximumFractionDigits: 3 });
const numero = (n: unknown) => cifras.format(Number(n));
const claseDe = (estado: string) => (estado === 'Anulado' ? 'is-cancelado' : estado === 'Aprobado' ? 'is-espera' : 'is-abierto');

@Component({
  selector: 'app-reportar-ajuste',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  template: `
    <form class="admin-formulario" [formGroup]="form" (ngSubmit)="reportar()" (input)="api.error.set('')" (change)="api.error.set('')"
          novalidate aria-labelledby="admin-reportar-ajuste">
      <h3 id="admin-reportar-ajuste" class="admin-subtitulo">Reportar un faltante o sobrante</h3>
      <div class="admin-campos">
        <label class="admin-campo admin-ancho"><span>Lote</span>
          <select formControlName="lote">
            @for (l of lotes(); track l.codigo) {
              <option [value]="l.codigo">{{ l.material }} · {{ cant(l.saldo, l.unidad) }}{{ l.caduca ? ' · caduca ' + l.caduca : '' }}</option>
            }
          </select>
        </label>
        <label class="admin-campo"><span>Qué pasó</span>
          <select formControlName="tipo"><option value="falta">Falta (se pierde)</option><option value="sobra">Sobra (se suma)</option></select>
        </label>
        <label class="admin-campo"><span>Cuánto ({{ unidad() }})</span><input type="text" inputmode="decimal" autocomplete="off" formControlName="cantidad" /></label>
        <label class="admin-campo admin-ancho"><span>Motivo</span><input #motivo type="text" autocomplete="off" formControlName="motivo" /></label>
      </div>
      @if (api.error()) { <p class="admin-error" role="alert">{{ api.error() }}</p> }
      <div class="admin-acciones">
        <button class="cuenta-pedido-otra admin-guardar" type="submit" [attr.aria-disabled]="api.trabajando() || null">{{ api.trabajando() ? 'Enviando…' : 'Reportar' }}</button>
      </div>
    </form>
  `,
})
export class ReportarAjuste implements OnInit {
  readonly lotes = input.required<Lote[]>();
  readonly reportado = output();

  protected readonly api = new Llamada();
  protected readonly form = new FormGroup({
    lote: new FormControl('', { nonNullable: true }),
    tipo: new FormControl<'falta' | 'sobra'>('falta', { nonNullable: true }),
    cantidad: new FormControl('', { nonNullable: true }),
    motivo: new FormControl('', { nonNullable: true }),
  });
  protected readonly numero = numero;
  protected readonly cant = cant;
  private readonly avisos = inject(AvisosService);
  private readonly motivo = viewChild.required<ElementRef<HTMLElement>>('motivo');

  ngOnInit(): void {
    this.form.controls.lote.setValue(this.lotes()[0].codigo);
  }

  protected unidad(): string {
    return this.lotes().find((l) => l.codigo === this.form.controls.lote.value)?.unidad ?? '';
  }

  protected async reportar(): Promise<void> {
    if (this.api.trabajando()) return;
    const v = this.form.getRawValue();
    const n = v.cantidad.trim().replace(',', '.');
    if (!/^\d{1,8}(\.\d{1,3})?$/.test(n) || Number(n) <= 0) {
      this.api.error.set('Pon cuánto falta o sobra: un número mayor que 0, con hasta 3 decimales.');
      return;
    }
    const hecho = await this.api.hacer('/admin/ajustes', 'POST', {
      motivo: limpiarLinea(v.motivo),
      lineas: [{ lote: v.lote, cantidad: `${v.tipo === 'falta' ? '-' : ''}${n}` }],
    });
    if (!hecho) {
      this.motivo().nativeElement.focus();
      return;
    }
    this.avisos.avisar('Reportaste el ajuste. Falta que otra persona lo apruebe.');
    this.form.patchValue({ cantidad: '', motivo: '' });
    this.reportado.emit();
  }
}

@Component({
  selector: 'li[app-ajuste]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Confirma],
  host: { class: 'admin-material' },
  template: `
    <div class="admin-material-cabeza">
      <h4 class="admin-proveedor-nombre">{{ a().codigo }}</h4>
      <span [class]="'admin-estado ' + claseDe(a().estado)">{{ a().estado }}</span>
    </div>
    <p class="admin-material-datos">
      {{ a().motivo }}<br />
      Lo reportó {{ a().hizo }} · {{ fecha() }}{{ a().autorizo ? ' · lo aprobó ' + a().autorizo : '' }}
    </p>
    <ul class="admin-lista admin-orden-lineas" [attr.aria-label]="'Lo que ajusta ' + a().codigo">
      @for (l of a().lineas; track l.lote) {
        <li>
          <span>{{ l.material }}<small>lote {{ l.lote }}</small></span>
          <strong>{{ +l.cantidad > 0 ? '+' : '' }}{{ cant(l.cantidad, l.unidad) }}{{ costos() && l.valor !== null ? ' · ' + dinero(+l.valor) : '' }}</strong>
        </li>
      }
    </ul>
    @if (a().estado === 'Abierto' && puedeAprobar() && !pregunta()) {
      <div class="admin-acciones">
        <button #aprobar class="cuenta-pedido-otra admin-guardar" type="button" [attr.aria-disabled]="api.trabajando() || null"
                [attr.aria-label]="'Aprobar el ajuste ' + a().codigo" (click)="armar('Aprobado')">Aprobar</button>
        <button #anular class="admin-cancelar" type="button" [attr.aria-disabled]="api.trabajando() || null"
                [attr.aria-label]="'Anular el ajuste ' + a().codigo" (click)="armar('Anulado')">Anular</button>
      </div>
    }
    @if (pregunta(); as estado) {
      <app-confirma [etiqueta]="'Confirmar el ajuste ' + a().codigo" [peligro]="estado === 'Anulado'"
                    [trabajando]="api.trabajando()" (confirmar)="cambiar(estado)" (dejar)="dejar($event)"
                    [texto]="estado === 'Aprobado' ? '¿Aprobar el ajuste ' + a().codigo + '? Cambia el inventario y la contabilidad, y ya no se anula.' : '¿Anular el ajuste ' + a().codigo + '? No se puede deshacer.'"
                    [si]="(estado === 'Aprobado' ? 'Sí, aprobar el ' : 'Sí, anular el ') + a().codigo" />
    }
    @if (api.error()) { <p class="admin-error" role="alert">{{ api.error() }}</p> }
  `,
})
export class AjusteItem {
  readonly a = input.required<Ajuste>();
  readonly costos = input(false);
  readonly puedeAprobar = input(false);
  readonly cambio = output();

  protected readonly api = new Llamada();
  protected readonly pregunta = signal<'Aprobado' | 'Anulado' | null>(null);
  protected readonly fecha = computed(() => marcaBonita(new Date(this.a().fecha)));
  protected readonly numero = numero;
  protected readonly cant = cant;
  protected readonly dinero = dinero;
  protected readonly claseDe = claseDe;
  private readonly avisos = inject(AvisosService);
  private readonly injector = inject(Injector);
  private readonly aprobar = viewChild<ElementRef<HTMLElement>>('aprobar');
  private readonly anular = viewChild<ElementRef<HTMLElement>>('anular');

  protected armar(estado: 'Aprobado' | 'Anulado'): void {
    if (this.api.trabajando()) return;
    this.pregunta.set(estado);
    this.avisos.avisar(`¿${estado === 'Aprobado' ? 'Aprobar' : 'Anular'} el ajuste ${this.a().codigo}? Pulsa «Sí» para confirmar o Escape para dejarlo.`);
  }

  protected dejar(volver: boolean): void {
    const estado = this.pregunta();
    this.pregunta.set(null);
    if (volver) enfocarLuego(this.injector, () => (estado === 'Anulado' ? this.anular() : this.aprobar()));
  }

  protected async cambiar(estado: string): Promise<void> {
    if (this.api.trabajando()) return;
    this.pregunta.set(null);
    const hecho = await this.api.hacer(`/admin/ajustes/${this.a().codigo}`, 'PUT', { estado });
    if (!hecho) return;
    this.avisos.avisar(`El ajuste ${this.a().codigo} quedó ${estado.toLowerCase()}.`);
    this.cambio.emit();
  }
}

@Component({
  selector: 'app-admin-ajustes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Seccion, ReportarAjuste, AjusteItem],
  template: `
    <app-seccion id="admin-ajustes" titulo="Ajustes" que="los ajustes" [carga]="carga">
      @if (carga.datos(); as d) {
        <p class="admin-nota">
          Para corregir el inventario con lo que hay de verdad. Lo aprueba otra persona{{ puedeAprobar() ? ': no puedes aprobar un ajuste que reportaste tú' : ' (el dueño)' }}.
        </p>
        @if (d.lotes.length) {
          <app-reportar-ajuste [lotes]="d.lotes" (reportado)="carga.refrescar()" />
        } @else {
          <p class="admin-vacio">No hay lotes con saldo que ajustar: primero hay que recibir una compra.</p>
        }
        <h3 class="admin-subtitulo">Ajustes</h3>
        @if (d.ajustes.length) {
          <ul class="admin-materiales">
            @for (a of d.ajustes; track a.codigo) {
              <li app-ajuste [a]="a" [costos]="d.costos" [puedeAprobar]="puedeAprobar()" (cambio)="carga.refrescar()"></li>
            }
          </ul>
        } @else {
          <p class="admin-vacio">Todavía no hay ajustes.</p>
        }
      }
    </app-seccion>
  `,
})
export class AjustesAdmin {
  protected readonly carga = cargar<DatosAjustes>('/admin/ajustes');
  private readonly panel = inject(PanelService);
  protected readonly puedeAprobar = computed(() => this.panel.permisos().includes('inventario.ajustar'));
}
