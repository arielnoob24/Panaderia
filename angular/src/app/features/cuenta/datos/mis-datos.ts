import { ChangeDetectionStrategy, Component, ElementRef, inject, signal, viewChild, viewChildren } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { AvisosService } from '../../../core/avisos.service';
import { avisoFaltan, fallaNombre, fallaTelefono, soloNueve } from '../../../core/cuenta/reglas-cuenta';
import { PedidoService } from '../../../core/pedido/pedido.service';
import { enterAvanza } from '../../../shared/formularios/enter-avanza';
import { limpiarLinea, regla, textoDe } from '../../../shared/formularios/validadores';
import { BotonGuardar } from '../comun/boton-guardar';
import { CampoCuenta } from '../comun/campo-cuenta';
import { MarcoCuenta } from '../comun/marco-cuenta';
import { pedidosGuardados } from '../comun/pedidos-guardados';
import { cerrarSesion } from '../comun/salir';

// ---- /cuenta: Mis datos ----------------------------------------------------------------
// Como frontend/src/cuenta/MisDatos.jsx: nombre, teléfono y dirección,
// editables aquí con las mismas reglas que al crear la cuenta (PUT /cuenta).
// El correo se ve pero no se cambia: es con el que se entra y adonde llega
// el comprobante. "Cerrar sesión" no borra la cuenta y lleva a la portada.
const ORDEN = ['nombre', 'telefono', 'direccion'] as const;
type Campo = (typeof ORDEN)[number];

@Component({
  selector: 'app-mis-datos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, MarcoCuenta, CampoCuenta, BotonGuardar],
  template: `
    <app-marco-cuenta paso="datos" titulo="Mis datos">
      <div #caja class="cuenta-formulario" (keydown)="alTeclear($event)">
        <div class="cuenta-cuerpo">
          <dl class="cuenta-datos cuenta-datos-correo">
            <div><dt>Correo</dt><dd>{{ auth.cuenta()?.correo }}</dd></div>
          </dl>
          <p class="cuenta-nota cuenta-nota-izq">El correo no se cambia aquí: es con el que entras y adonde te llega el comprobante.</p>
          <app-campo-cuenta #campo id="editar-nombre" etiqueta="Nombre y apellido" autocompletar="name" [largo]="60"
                            [control]="form.controls.nombre" [error]="errorDe('nombre')" (dejar)="tocar('nombre')" />
          <app-campo-cuenta #campo id="editar-telefono" etiqueta="Teléfono" tipo="tel" teclado="numeric" autocompletar="tel-national"
                            ayuda="990001122" prefijo="+593" [control]="form.controls.telefono" [error]="errorDe('telefono')" (dejar)="tocar('telefono')" />
          <app-campo-cuenta #campo id="editar-direccion" etiqueta="Dirección" autocompletar="street-address" [largo]="80"
                            ayuda="Calle, número y una referencia" [opcional]="true" [control]="form.controls.direccion" (dejar)="tocar('direccion')" />
          <p class="cuenta-hecho" [hidden]="!hecho()">@if (hecho()) { <span class="texto-suave">{{ hecho() }}</span> }</p>
        </div>
        <div class="cuenta-pie">
          <p class="cuenta-aviso" role="alert" [hidden]="!aviso()">@if (aviso()) { <span class="texto-suave">{{ aviso() }}</span> }</p>
          <button app-boton-guardar #guardar [ocupado]="ocupado()" (pulsar)="alGuardar()"></button>
          <a class="cuenta-editar cuenta-ver-pedidos" routerLink="/cuenta/pedidos">
            {{ pedidos()?.length ? 'Ver mis pedidos (' + pedidos()?.length + ')' : 'Ver mis pedidos' }}
          </a>
          <a class="cuenta-editar cuenta-ver-pedidos" routerLink="/cuenta/pago">Forma de pago</a>
          <button class="button button-otro cuenta-salir" type="button" (click)="salir()">Cerrar sesión</button>
        </div>
      </div>
    </app-marco-cuenta>
  `,
})
export class MisDatos {
  protected readonly auth = inject(AuthService);
  private readonly pedido = inject(PedidoService);
  private readonly avisos = inject(AvisosService);
  protected readonly pedidos = pedidosGuardados();
  protected readonly salir = cerrarSesion();

  // El formulario arranca con lo que ya hay: se corrige, no se reescribe.
  private readonly c = this.auth.cuenta();
  protected readonly form = new FormGroup({
    nombre: new FormControl(this.c?.nombre ?? '', { nonNullable: true, validators: regla(fallaNombre) }),
    telefono: new FormControl(this.c?.telefono ?? '', { nonNullable: true, validators: regla(fallaTelefono) }),
    direccion: new FormControl(this.c?.direccion ?? '', { nonNullable: true }),
  });
  private readonly tocados = signal(new Set<Campo>());
  private readonly intentado = signal(false);
  private readonly valores = signal(this.form.getRawValue());
  protected readonly aviso = signal('');
  protected readonly hecho = signal('');
  protected readonly ocupado = signal(false);

  private readonly caja = viewChild.required<ElementRef<HTMLElement>>('caja');
  private readonly campos = viewChildren<CampoCuenta>('campo');
  private readonly guardar = viewChild.required<BotonGuardar>('guardar');

  constructor() {
    const { telefono } = this.form.controls;
    telefono.valueChanges.subscribe((v) => {
      const n = soloNueve(v);
      if (n !== v) telefono.setValue(n, { emitEvent: false });
    });
    this.form.valueChanges.subscribe(() => {
      this.valores.set(this.form.getRawValue());
      // "Guardamos tus cambios" deja de ser verdad en cuanto se toca algo.
      this.hecho.set('');
      this.guardar().olvidar();
    });
  }

  protected errorDe(campo: Campo): string {
    this.valores();
    return this.intentado() || this.tocados().has(campo) ? textoDe(this.form.controls[campo]) : '';
  }

  protected tocar(campo: Campo): void {
    if (!this.tocados().has(campo)) this.tocados.update((t) => new Set(t).add(campo));
  }

  protected alTeclear(e: KeyboardEvent): void {
    enterAvanza(e, this.caja().nativeElement, () => void this.alGuardar());
  }

  protected async alGuardar(): Promise<void> {
    if (this.ocupado()) return;
    const malos = ORDEN.filter((c) => this.form.controls[c].invalid);
    if (malos.length) {
      this.intentado.set(true);
      this.aviso.set(avisoFaltan(malos.length));
      this.campos()[ORDEN.indexOf(malos[0])].enfocar();
      return;
    }
    const raw = this.form.getRawValue();
    const v = { nombre: limpiarLinea(raw.nombre, 60), telefono: raw.telefono, direccion: limpiarLinea(raw.direccion, 80) };
    const antes = this.auth.cuenta()?.direccion ?? '';
    this.ocupado.set(true);
    const problema = await this.auth.editar({ ...v, metodo: this.auth.cuenta()?.metodo ?? 'efectivo' });
    this.ocupado.set(false);
    if (problema) { this.hecho.set(''); this.aviso.set(problema); return; }
    // Si la dirección del pedido era la de la cuenta, cambia con ella. Si en
    // el pedido se escribió otra, esa manda, igual que al entrar.
    const enPedido = this.pedido.entrega().direccion;
    if ((enPedido && enPedido === antes) || (!enPedido && v.direccion)) {
      this.pedido.hacer({ tipo: 'entrega', campo: 'direccion', valor: v.direccion });
    }
    this.form.setValue(v, { emitEvent: false });
    this.valores.set(v);
    this.intentado.set(false);
    this.tocados.set(new Set());
    this.aviso.set('');
    this.hecho.set('Guardamos tus cambios.');
    this.guardar().hecho();
    this.avisos.avisar('Guardamos tus cambios.');
  }
}
