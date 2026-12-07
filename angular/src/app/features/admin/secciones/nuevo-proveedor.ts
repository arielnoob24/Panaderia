import { ChangeDetectionStrategy, Component, ElementRef, inject, input, output } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { AvisosService } from '../../../core/avisos.service';
import { Llamada, limpios } from '../comun/admin';
import { diasCreditoBuenos } from '../comun/inventario';
import type { ProveedorAdmin } from './ordenes';

// ---- Panel, Compras: el formulario de un proveedor nuevo ---------------------------------
// Como frontend/src/admin/Compras.jsx, más las condiciones de pago (días de
// crédito, 0 = contado). Está aparte porque se usa en dos sitios: en la
// lista de proveedores y "en caliente", mientras se arma una orden de compra.

const texto = (v = '') => new FormControl(v, { nonNullable: true });

@Component({
  selector: 'app-nuevo-proveedor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  template: `
    <form class="admin-formulario" [formGroup]="form" (ngSubmit)="crear()" (input)="api.error.set('')" (change)="api.error.set('')"
          novalidate [attr.aria-labelledby]="'admin-nuevo-prov-' + lugar()">
      <h3 [id]="'admin-nuevo-prov-' + lugar()" class="admin-subtitulo">Nuevo proveedor</h3>
      <div class="admin-campos">
        <label class="admin-campo"><span>Factura con</span>
          <select formControlName="tipo"><option value="05">Cédula</option><option value="04">RUC</option></select>
        </label>
        <label class="admin-campo"><span>{{ form.controls.tipo.value === '04' ? 'RUC' : 'Cédula' }}</span>
          <input type="text" inputmode="numeric" autocomplete="off" formControlName="identificacion"
                 [attr.aria-describedby]="api.error() ? 'admin-error-prov-' + lugar() : null" />
        </label>
        <label class="admin-campo admin-ancho"><span>Nombre o razón social</span>
          <input type="text" autocomplete="off" formControlName="razonSocial" />
        </label>
        <label class="admin-campo"><span>Correo</span><input type="email" autocomplete="off" formControlName="correo" /></label>
        <label class="admin-campo"><span>Celular (opcional)</span><input type="text" inputmode="tel" autocomplete="off" formControlName="celular" /></label>
        <label class="admin-campo"><span>Teléfono fijo (opcional)</span><input type="text" inputmode="tel" autocomplete="off" formControlName="telefono" /></label>
        <label class="admin-campo admin-ancho"><span>Dirección</span><input type="text" autocomplete="off" formControlName="direccion" /></label>
        <label class="admin-campo"><span>Días de crédito (0 = contado)</span>
          <input type="text" inputmode="numeric" autocomplete="off" formControlName="diasCredito"
                 [attr.aria-invalid]="(api.error() && !diasCreditoBuenos(form.controls.diasCredito.value)) || null" />
        </label>
        <label class="admin-campo"><span>Cantón</span>
          <select formControlName="canton">
            @for (c of cantones(); track c.codigo) { <option [value]="c.codigo">{{ c.nombre }}</option> }
          </select>
        </label>
      </div>
      @if (api.error()) { <p [id]="'admin-error-prov-' + lugar()" class="admin-error" role="alert">{{ api.error() }}</p> }
      <div class="admin-acciones">
        <button class="cuenta-pedido-otra admin-guardar" type="submit" [attr.aria-disabled]="api.trabajando() || null">{{ api.trabajando() ? 'Creando…' : 'Crear proveedor' }}</button>
        <button class="admin-ver-mov" type="button" (click)="cerrar.emit()">Cancelar</button>
      </div>
    </form>
  `,
})
export class NuevoProveedor {
  readonly cantones = input.required<{ codigo: string; nombre: string }[]>();
  /** Para que los id no se repitan si hay dos formularios en la página. */
  readonly lugar = input('lista');
  readonly creado = output<ProveedorAdmin>();
  readonly cerrar = output();

  protected readonly api = new Llamada();
  protected readonly form = new FormGroup({
    tipo: texto('05'), identificacion: texto(), razonSocial: texto(), correo: texto(),
    celular: texto(), telefono: texto(), direccion: texto(), canton: texto('1501'), diasCredito: texto('0'),
  });
  private readonly avisos = inject(AvisosService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly diasCreditoBuenos = diasCreditoBuenos;

  protected async crear(): Promise<void> {
    if (this.api.trabajando()) return;
    const v = limpios(this.form.getRawValue());
    // Lo obligatorio se avisa aquí, sin ir al servidor; la base revisa el resto.
    const faltan = [
      !v.identificacion && (v.tipo === '04' ? 'el RUC' : 'la cédula'),
      !v.razonSocial && 'el nombre o razón social',
      !v.correo && 'el correo',
      !v.direccion && 'la dirección',
    ].filter(Boolean);
    if (faltan.length) {
      this.api.error.set(`Falta ${faltan.join(', ').replace(/, ([^,]*)$/, ' y $1')}.`);
      return;
    }
    if (!diasCreditoBuenos(v.diasCredito)) {
      this.api.error.set('Los días de crédito van de 0 (contado) a 365.');
      return;
    }
    const hecho = await this.api.hacer<ProveedorAdmin>('/admin/proveedores', 'POST', { ...v, diasCredito: Number(v.diasCredito) });
    if (!hecho) {
      if (this.api.error()) this.host.nativeElement.querySelector('input')?.focus();
      return;
    }
    this.creado.emit(hecho.datos);
    this.avisos.avisar(`Creaste el proveedor ${hecho.datos.razonSocial}.`);
  }
}
