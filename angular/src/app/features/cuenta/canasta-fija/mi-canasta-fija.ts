import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { AvisosService } from '../../../core/avisos.service';
import { CatalogoService } from '../../../core/catalogo/catalogo.service';
import { dinero, idDe } from '../../../core/catalogo/producto';
import { CanastaFijaService, MAX_LINEAS } from '../../../core/cuenta/canasta-fija.service';
import { pedirOtraVez } from '../../../core/pedido/pedir-otra-vez';
import { MAX_UNIDADES } from '../../../core/pedido/pedido';
import { PedidoService } from '../../../core/pedido/pedido.service';
import { CanastaService } from '../../store/canasta/canasta.service';
import { MarcoCuenta } from '../comun/marco-cuenta';

// ---- /cuenta/canasta: Mi canasta predeterminada ------------------------------------
// Como frontend/src/cuenta/MiCanastaFija.jsx: la canasta que se arma una vez
// y se pide cuando se quiere. Se arma aquí (elegir un producto y ajustar
// cantidades) o desde la canasta normal, con "Guardar como mi canasta
// predeterminada". "Pedir mi canasta" la suma a la canasta con el precio de
// hoy y la abre para revisar antes de pagar.
interface Opcion { nombre: string; precio: number; disponible: boolean; }

@Component({
  selector: 'app-mi-canasta-fija',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MarcoCuenta],
  template: `
    <app-marco-cuenta paso="canasta" titulo="Mi canasta predeterminada">
      <div class="cuenta-fija">
        <p class="cuenta-fija-dicho">
          Arma una vez lo que sueles pedir y pídelo cuando quieras. Se suma a tu canasta con los precios de hoy y puedes
          cambiarla antes de pagar.
        </p>
        <div class="cuenta-fija-agregar">
          <label for="fija-producto">Añadir un producto</label>
          <div class="cuenta-fija-agregar-fila">
            <select id="fija-producto" [formControl]="producto">
              <option value="">Elige un producto</option>
              @for (o of disponibles(); track o.nombre) { <option [value]="o.nombre">{{ o.nombre }} · {{ dinero(o.precio) }}</option> }
            </select>
            <button class="cuenta-fija-boton" type="button" [disabled]="!elegido()" (click)="agregar()">Añadir</button>
          </div>
        </div>
        @if (!fija.lineas().length) {
          <p class="cuenta-fija-vacio">
            Aún no tienes una canasta predeterminada. Añade productos aquí, o arma tu canasta en la tienda y toca «Guardar como
            mi canasta predeterminada».
          </p>
        } @else {
          <ul class="cuenta-fija-lista">
            @for (l of fija.lineas(); track l.nombre) {
              <li class="cuenta-fija-linea" [class.is-ido]="!deHoy().get(idDe(l.nombre))?.disponible">
                <div class="cuenta-fija-datos">
                  <strong>{{ l.nombre }}</strong>
                  <span>{{ estado(l.nombre) }}</span>
                </div>
                <div class="cuenta-fija-cantidad" role="group" [attr.aria-label]="'Cantidad de ' + l.nombre">
                  <button type="button" [attr.aria-label]="'Quitar una unidad de ' + l.nombre" (click)="cambiar(l.nombre, l.cantidad - 1)">−</button>
                  <output aria-live="polite">{{ l.cantidad }}</output>
                  <button type="button" [disabled]="l.cantidad >= max" [attr.aria-label]="'Sumar una unidad de ' + l.nombre"
                          (click)="cambiar(l.nombre, l.cantidad + 1)">+</button>
                </div>
                <button class="cuenta-fija-quitar" type="button" [attr.aria-label]="'Quitar ' + l.nombre + ' de la canasta predeterminada'"
                        (click)="cambiar(l.nombre, 0)">Quitar</button>
              </li>
            }
          </ul>
          <p class="cuenta-fija-total">Con los precios de hoy: <strong>{{ dinero(total()) }}</strong></p>
          <p class="cuenta-fija-acciones"><button class="button button-yellow" type="button" (click)="pedir()">Pedir mi canasta</button></p>
        }
        @if (nota()) { <p class="cuenta-fija-nota">{{ nota() }}</p> }
      </div>
    </app-marco-cuenta>
  `,
})
export class MiCanastaFija {
  protected readonly fija = inject(CanastaFijaService);
  private readonly catalogo = inject(CatalogoService);
  private readonly pedido = inject(PedidoService);
  private readonly canasta = inject(CanastaService);
  private readonly avisos = inject(AvisosService);
  protected readonly dinero = dinero;
  protected readonly idDe = idDe;
  protected readonly max = MAX_UNIDADES;
  protected readonly nota = signal('');
  // El producto elegido, en un control del formulario reactivo. Solo vale
  // un nombre de la lista de hoy: un valor cambiado a mano en la página no
  // entra en la canasta.
  protected readonly producto = new FormControl('', { nonNullable: true });
  protected readonly elegido = toSignal(this.producto.valueChanges, { initialValue: '' });

  // Todo lo que se puede elegir hoy: una opción por producto, o por tamaño.
  private readonly opciones = computed<Opcion[]>(() => this.catalogo.productos().flatMap((p) => (p.tamanos.length
    ? p.tamanos.map((t) => ({ nombre: `${p.nombre} ${t.valor}`, precio: t.precio, disponible: p.disponible }))
    : [{ nombre: p.nombre, precio: p.precio, disponible: p.disponible }])));
  protected readonly deHoy = computed(() => new Map(this.opciones().map((o) => [idDe(o.nombre), o])));
  protected readonly disponibles = computed(() =>
    this.opciones().filter((o) => o.disponible && !this.fija.lineas().some((l) => l.nombre === o.nombre)));
  protected readonly total = computed(() => this.fija.lineas().reduce((s, l) => {
    const hoy = this.deHoy().get(idDe(l.nombre));
    return s + (hoy?.disponible ? hoy.precio * l.cantidad : 0);
  }, 0));

  protected estado(nombre: string): string {
    const hoy = this.deHoy().get(idDe(nombre));
    if (hoy?.disponible) return dinero(hoy.precio);
    return hoy ? 'Agotado hoy' : 'Ya no lo tenemos';
  }

  private decir(texto: string): void {
    this.avisos.avisar(texto);
    this.nota.set(texto);
  }

  protected cambiar(nombre: string, cantidad: number): void {
    const lineas = this.fija.lineas();
    if (cantidad < 1) {
      this.fija.poner(lineas.filter((l) => l.nombre !== nombre));
      this.decir(`${nombre} salió de tu canasta predeterminada.`);
      return;
    }
    this.fija.poner(lineas.map((l) => (l.nombre === nombre ? { ...l, cantidad: Math.min(cantidad, MAX_UNIDADES) } : l)));
  }

  protected agregar(): void {
    const elegido = this.producto.value;
    if (!this.disponibles().some((o) => o.nombre === elegido)) return;
    if (this.fija.lineas().length >= MAX_LINEAS) {
      this.decir(`Tu canasta predeterminada ya tiene ${MAX_LINEAS} productos, que es el máximo.`);
      return;
    }
    this.fija.poner([...this.fija.lineas(), { nombre: elegido, cantidad: 1 }]);
    this.decir(`${elegido} entró en tu canasta predeterminada.`);
    this.producto.setValue('');
  }

  protected pedir(): void {
    const r = pedirOtraVez({ lineas: this.fija.lineas() }, this.catalogo.productos(), this.pedido.lineas());
    if (r.entro) {
      this.pedido.hacer({ tipo: 'sumar', lineas: r.lineas });
      this.canasta.abrir();
    }
    this.decir(r.aviso);
  }
}
