import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, input, output, signal } from '@angular/core';
import { ANCHOS, Producto, dinero, fotoDe, idDe, nombreCategoria } from '../../../../core/catalogo/producto';
import { ControlCantidad } from '../../canasta/control-cantidad/control-cantidad';
import { BotonFavorito } from '../boton-favorito';

// Cuánto mide la foto en la cuadrícula: dos por fila en el teléfono, tres
// en la tableta y, en escritorio, ninguna pasa de unos 260 px.
const SIZES = '(max-width: 680px) calc(50vw - 23px), (max-width: 900px) calc(33vw - 30px), 260px';

// ---- La ficha de un producto -------------------------------------------
// Migración de frontend/src/catalogo/FichaProducto.jsx, con las mismas
// clases y el mismo HTML. La ficha no decide si se ve ni en qué puesto va:
// eso lo calcula el catálogo y se lo pasa. Ella pinta y avisa del tamaño
// elegido (ordenar por precio usa el del tamaño que se está viendo).
// El propio <article> es el componente: así la cuadrícula lo esconde
// (hidden) como en React. El puesto lo da el orden del documento (el
// catálogo las pinta ya ordenadas), para que Tab siga al orden que se ve.
@Component({
  selector: 'article[app-ficha-producto]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Sin encapsulación: ficha-producto.css es copia del CSS del sitio React.
  encapsulation: ViewEncapsulation.None,
  imports: [ControlCantidad, BotonFavorito],
  templateUrl: './ficha-producto.html',
  styleUrl: './ficha-producto.css',
  host: {
    class: 'product-card',
    '[class.catalog-enter]': 'entrando()',
    '[hidden]': '!visible()',
    '[style.--catalog-delay]': "retraso() === undefined ? null : retraso() + 'ms'",
    '[attr.data-available]': "producto().disponible ? null : 'false'",
    '[attr.data-category]': 'producto().categoria',
  },
})
export class FichaProducto {
  readonly producto = input.required<Producto>();
  readonly visible = input(true);
  // Las primeras fichas de la lista se ven sin bajar: su foto no espera.
  readonly primera = input(false);
  readonly retraso = input<number>();
  readonly entrando = input(false);
  readonly elegido = input(0);
  readonly elegir = output<number>();

  protected readonly dinero = dinero;
  protected readonly sizes = SIZES;
  protected readonly id = computed(() => idDe(this.producto().nombre));
  protected readonly categoria = computed(() => nombreCategoria(this.producto().categoria));
  // El src de reserva (para quien no entienda srcset) es el grande.
  protected readonly src = computed(() => fotoDe(this.producto(), 840));
  protected readonly srcset = computed(() => ANCHOS.map((w) => `${fotoDe(this.producto(), w)} ${w}w`).join(', '));
  // Con tamaños, el precio es el del elegido.
  protected readonly precio = computed(() => this.producto().tamanos[this.elegido()]?.precio ?? this.producto().precio);
  // Cuánto queda hoy del tamaño elegido (o del producto), si se sabe.
  protected readonly quedan = computed(() => {
    const t = this.producto().tamanos[this.elegido()];
    return t ? (t.existencia ?? null) : (this.producto().existencia ?? null);
  });
  // El nombre de la línea de la canasta: con tamaño, lleva el tamaño
  // ("Pan de yuca grande"), y así cada tamaño es su propia línea.
  protected readonly nombreLinea = computed(() => {
    const t = this.producto().tamanos[this.elegido()];
    return t ? `${this.producto().nombre} ${t.valor}` : this.producto().nombre;
  });

  // Mientras la foto llega, su hueco late; si no llega, dice "Imagen no disponible".
  protected readonly foto = signal<'cargando' | 'lista' | 'fallo'>('cargando');
}
