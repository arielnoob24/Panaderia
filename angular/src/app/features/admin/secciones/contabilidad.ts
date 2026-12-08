import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { documentoClaro, numeroDe } from '../comun/inventario';
import { dinero } from '../../../core/catalogo/producto';
import { marcaBonita } from '../../../core/pedido/pedido';
import { AvisosService } from '../../../core/avisos.service';
import { Llamada, cargar, enfocarLuego } from '../comun/admin';
import { Seccion } from '../comun/seccion';
import { Confirma } from '../comun/confirma';

// ---- Panel, Contabilidad: los asientos y los saldos ---------------------------------------
// Como frontend/src/admin/Contabilidad.jsx. Lo que venden, compran, producen
// y pagan los otros módulos deja un asiento "Pendiente"; aquí se aprueba o se
// anula. Solo los aprobados cuentan en los saldos. Uno que no cuadra no se
// aprueba: queda "Con error". Aprobar y anular no se deshacen y piden confirmar.

interface Asiento {
  codigo: string; descripcion: string; estado: string; origen: string; fecha: string; aprobo?: string;
  debe: number; haber: number; cuadra: boolean;
  lineas: { cuenta: string; nombre: string; debe: number; haber: number }[];
}
interface DatosContabilidad {
  asientos: Asiento[];
  porAprobar: number;
  saldos: { cuenta: string; nombre: string; debe: number; haber: number; saldo: number }[];
}

const ABIERTOS = ['Abierto', 'Pendiente', 'Con error'];

@Component({
  selector: 'li[app-asiento]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Confirma],
  host: { class: 'admin-material' },
  template: `
    <div class="admin-material-cabeza">
      <h4 class="admin-proveedor-nombre">{{ a().descripcion }}</h4>
      <span [class]="a().estado === 'Anulado' || a().estado === 'Con error' ? 'admin-agotado' : 'admin-estado' + (abierto() ? ' is-abierto' : '')">{{ a().estado }}</span>
    </div>
    <p class="admin-material-datos">
      <span [title]="a().codigo">{{ documentoClaro(a().codigo) }}</span> · {{ a().origen }} · <span class="admin-fecha">{{ fecha() }}</span>
      @if (a().aprobo) { <br />Aprobó {{ a().aprobo }} }
    </p>
    <ul class="admin-lista admin-orden-lineas" [attr.aria-label]="'Líneas del asiento ' + a().codigo">
      @for (l of a().lineas; track l.cuenta) {
        <li>
          <span>{{ l.nombre }}<small>{{ l.cuenta }}</small></span>
          <span>{{ +l.debe ? 'Debe ' + dinero(+l.debe) : 'Haber ' + dinero(+l.haber) }}</span>
        </li>
      }
    </ul>
    <p class="admin-material-datos">
      Debe {{ dinero(+a().debe) }} · Haber {{ dinero(+a().haber) }} · @if (a().cuadra) { Cuadra } @else { <strong>No cuadra</strong> }
    </p>
    @if (abierto()) {
      <div class="admin-acciones">
        <button #aprobar class="cuenta-pedido-otra admin-guardar" type="button" [attr.aria-disabled]="api.trabajando() || null"
                [attr.aria-label]="'Aprobar el asiento ' + a().codigo" (click)="armar('Aprobado')">Aprobar</button>
        <button #anular class="admin-cancelar" type="button" [attr.aria-disabled]="api.trabajando() || null"
                [attr.aria-label]="'Anular el asiento ' + a().codigo" (click)="armar('Anulado')">Anular</button>
      </div>
    }
    @if (pregunta(); as estado) {
      <app-confirma [etiqueta]="'Confirmar sobre el asiento ' + a().codigo" [peligro]="estado === 'Anulado'"
                    [trabajando]="api.trabajando()" (confirmar)="cambiar(estado)" (dejar)="dejar($event)"
                    [texto]="estado === 'Aprobado' ? '¿Aprobar el asiento ' + numeroDe(a().codigo) + '? Entra a los saldos y ya no se puede cambiar.' : '¿Anular el asiento ' + numeroDe(a().codigo) + '? No se puede deshacer.'"
                    [si]="estado === 'Aprobado' ? 'Sí, aprobar' : 'Sí, anular'" />
    }
    @if (api.error()) { <p class="admin-error" role="alert">{{ api.error() }}</p> }
  `,
})
export class AsientoItem {
  protected readonly numeroDe = numeroDe;
  readonly a = input.required<Asiento>();
  readonly cambio = output<Asiento>();

  protected readonly api = new Llamada();
  protected readonly pregunta = signal<'Aprobado' | 'Anulado' | null>(null);
  protected readonly abierto = computed(() => ABIERTOS.includes(this.a().estado));
  protected readonly fecha = computed(() => marcaBonita(new Date(this.a().fecha)));
  protected readonly dinero = dinero;
  protected readonly documentoClaro = documentoClaro;
  private readonly avisos = inject(AvisosService);
  private readonly injector = inject(Injector);
  private readonly aprobar = viewChild<ElementRef<HTMLElement>>('aprobar');
  private readonly anular = viewChild<ElementRef<HTMLElement>>('anular');

  protected armar(estado: 'Aprobado' | 'Anulado'): void {
    if (this.api.trabajando()) return;
    this.pregunta.set(estado);
    this.avisos.avisar(`¿${estado === 'Aprobado' ? 'Aprobar' : 'Anular'} el asiento ${this.a().codigo}? Pulsa «Sí» para confirmar o Escape para dejarlo.`);
  }

  protected dejar(volver: boolean): void {
    const estado = this.pregunta();
    this.pregunta.set(null);
    if (volver) enfocarLuego(this.injector, () => (estado === 'Anulado' ? this.anular() : this.aprobar()));
  }

  protected async cambiar(estado: string): Promise<void> {
    if (this.api.trabajando()) return;
    this.pregunta.set(null);
    const hecho = await this.api.hacer<Asiento>(`/admin/contabilidad/${this.a().codigo}`, 'PUT', { estado });
    if (!hecho) return;
    const nuevo = hecho.datos;
    this.cambio.emit(nuevo);
    const c = this.a().codigo;
    this.avisos.avisar(nuevo.estado === 'Con error'
      ? `El asiento ${c} no cuadra y no se pudo aprobar.`
      : `${nuevo.estado === 'Aprobado' ? 'Aprobaste' : 'Anulaste'} el asiento ${c}.`);
  }
}

@Component({
  selector: 'app-admin-contabilidad',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Seccion, AsientoItem],
  template: `
    <app-seccion id="admin-contabilidad" titulo="Contabilidad" que="la contabilidad" [carga]="carga">
      @if (carga.datos(); as d) {
        <p class="admin-nota">{{ d.porAprobar ? d.porAprobar + (d.porAprobar === 1 ? ' asiento espera' : ' asientos esperan') + ' tu aprobación.' : 'No hay asientos por aprobar.' }}</p>
        <div class="admin-acciones" role="group" aria-label="Qué asientos ver">
          <button type="button" class="admin-ver-mov" [attr.aria-pressed]="ver() === 'porAprobar'" (click)="ver.set('porAprobar')">Por aprobar</button>
          <button type="button" class="admin-ver-mov" [attr.aria-pressed]="ver() === 'todos'" (click)="ver.set('todos')">Todos</button>
        </div>
        <h3 class="admin-subtitulo">Asientos</h3>
        @if (lista().length) {
          <ul class="admin-materiales">
            @for (a of lista(); track a.codigo) { <li app-asiento [a]="a" (cambio)="reemplazar($event)"></li> }
          </ul>
        } @else {
          <p class="admin-vacio">{{ ver() === 'porAprobar' ? 'No hay asientos por aprobar.' : 'Todavía no hay asientos.' }}</p>
        }
        <h3 class="admin-subtitulo">Saldos de las cuentas</h3>
        @if (d.saldos.length) {
          <ul class="admin-lista admin-orden-lineas" aria-label="Saldos de las cuentas">
            @for (c of d.saldos; track c.cuenta) {
              <li>
                <span>{{ c.nombre }}<small>{{ c.cuenta }} · Debe {{ dinero(+c.debe) }} · Haber {{ dinero(+c.haber) }}</small></span>
                <span>{{ dinero(+c.saldo) }}</span>
              </li>
            }
          </ul>
        } @else {
          <p class="admin-vacio">Todavía no hay asientos aprobados: los saldos salen de ellos.</p>
        }
      }
    </app-seccion>
  `,
})
export class ContabilidadAdmin {
  protected readonly carga = cargar<DatosContabilidad>('/admin/contabilidad');
  protected readonly ver = signal<'porAprobar' | 'todos'>('porAprobar');
  protected readonly lista = computed(() => {
    const todos = this.carga.datos()?.asientos ?? [];
    return this.ver() === 'porAprobar' ? todos.filter((a) => ABIERTOS.includes(a.estado)) : todos;
  });
  protected readonly dinero = dinero;
  private readonly injector = inject(Injector);
  private readonly seccion = viewChild.required(Seccion);

  protected reemplazar(a: Asiento): void {
    const d = this.carga.datos()!;
    const asientos = d.asientos.map((x) => (x.codigo === a.codigo ? a : x));
    this.carga.ponerDatos({ ...d, asientos, porAprobar: asientos.filter((x) => ABIERTOS.includes(x.estado)).length });
    // Un asiento cerrado sale de "Por aprobar": el foco va al título.
    if (this.ver() === 'porAprobar' && !ABIERTOS.includes(a.estado)) {
      afterNextRender(() => this.seccion().enfocar(), { injector: this.injector });
    }
    // Los saldos cambian al aprobar: se piden otra vez sin tapar la pantalla.
    void this.carga.refrescar(true);
  }
}
