import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AvisosService } from '../../../core/avisos.service';
import { CatalogoService } from '../../../core/catalogo/catalogo.service';
import { Producto, dinero } from '../../../core/catalogo/producto';
import { FavoritosService } from '../../../core/cuenta/favoritos.service';
import { pedirOtraVez } from '../../../core/pedido/pedir-otra-vez';
import { PedidoService } from '../../../core/pedido/pedido.service';
import { CanastaService } from '../../store/canasta/canasta.service';
import { MarcoCuenta } from '../comun/marco-cuenta';

// ---- /cuenta/favoritos: Mis favoritos ----------------------------------------------
// Como frontend/src/cuenta/MisFavoritos.jsx: lo que la cuenta guardó con el
// corazón, cada uno con "Agregar" a la canasta y "Quitar". Lo que entra a la
// canasta lo decide la regla de "Pedir otra vez": solo lo disponible, con el
// precio de hoy, una unidad (en su primer tamaño). Un favorito que ya no
// existe en el catálogo se muestra aparte, para poder quitarlo.

// El primer tamaño es el de la ficha al abrir la tienda.
const lineaDe = (p: Producto) => (p.tamanos.length ? `${p.nombre} ${p.tamanos[0].valor}` : p.nombre);
const precioDe = (p: Producto) => (p.tamanos.length ? p.tamanos[0].precio : p.precio);

@Component({
  selector: 'app-mis-favoritos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MarcoCuenta],
  template: `
    <app-marco-cuenta paso="favoritos" titulo="Mis favoritos">
      @if (!favoritos.lista().length) {
        <div class="cuenta-favoritos-vacio">
          <p>Aún no tienes favoritos. Toca el corazón de un producto en la tienda y lo verás aquí.</p>
          <a class="button button-yellow" routerLink="/tienda">Ir a la tienda</a>
        </div>
      } @else {
        <div class="cuenta-favoritos">
          @if (nota()) { <p class="cuenta-favoritos-nota">{{ nota() }}</p> }
          <ul class="cuenta-favoritos-lista">
            @for (p of vivos(); track p.nombre) {
              <li class="cuenta-favorito">
                <div class="cuenta-favorito-datos">
                  <strong>{{ p.nombre }}</strong>
                  <span>{{ p.disponible ? (p.tamanos.length ? p.tamanos[0].valor + ' · ' : '') + dinero(precioDe(p)) : 'Agotado, vuelve mañana' }}</span>
                </div>
                <button class="cuenta-favorito-agregar" type="button" [disabled]="!p.disponible" [attr.aria-label]="'Agregar ' + p.nombre + ' a la canasta'"
                        (click)="agregar(p)">Agregar</button>
                <button class="cuenta-favorito-quitar" type="button" [attr.aria-label]="'Quitar ' + p.nombre + ' de favoritos'"
                        (click)="favoritos.alternar(p.nombre)">Quitar</button>
              </li>
            }
            @for (n of idos(); track n) {
              <li class="cuenta-favorito is-ido">
                <div class="cuenta-favorito-datos"><strong>{{ n }}</strong><span>Ya no lo tenemos</span></div>
                <button class="cuenta-favorito-quitar" type="button" [attr.aria-label]="'Quitar ' + n + ' de favoritos'"
                        (click)="favoritos.alternar(n)">Quitar</button>
              </li>
            }
          </ul>
        </div>
      }
    </app-marco-cuenta>
  `,
})
export class MisFavoritos {
  protected readonly favoritos = inject(FavoritosService);
  private readonly catalogo = inject(CatalogoService);
  private readonly pedido = inject(PedidoService);
  private readonly canasta = inject(CanastaService);
  private readonly avisos = inject(AvisosService);
  protected readonly dinero = dinero;
  protected readonly precioDe = precioDe;
  protected readonly nota = signal('');

  private readonly porNombre = computed(() => new Map(this.catalogo.productos().map((p) => [p.nombre, p])));
  protected readonly vivos = computed(() => this.favoritos.lista().map((n) => this.porNombre().get(n)).filter((p): p is Producto => !!p));
  protected readonly idos = computed(() => this.favoritos.lista().filter((n) => !this.porNombre().has(n)));

  // Una unidad del favorito, como si fuera un pedido guardado.
  protected agregar(p: Producto): void {
    const r = pedirOtraVez({ lineas: [{ nombre: lineaDe(p), cantidad: 1 }] }, this.catalogo.productos(), this.pedido.lineas());
    if (r.entro) {
      this.pedido.hacer({ tipo: 'sumar', lineas: r.lineas });
      this.canasta.abrir();
    }
    this.avisos.avisar(r.aviso);
    this.nota.set(r.aviso);
  }
}
