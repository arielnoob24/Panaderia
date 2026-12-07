import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, ViewEncapsulation, afterRenderEffect, computed, inject, input,
  signal, viewChild,
} from '@angular/core';
import { AvisosService } from '../../../../core/avisos.service';
import { idDe } from '../../../../core/catalogo/producto';
import {
  EstadoPedido, MAX_UNIDADES, avisoTope, cantidadDe, consejoTope, enTope, productos, unidades,
} from '../../../../core/pedido/pedido';
import { PedidoService } from '../../../../core/pedido/pedido.service';
import { Icono } from '../../../../shared/icono/icono';
import { CanastaService } from '../canasta.service';
import { destellar, numeroQueEntra, soltarGolpe } from '../golpes';

const cuantosQuedan = (estado: EstadoPedido) => `${productos(unidades(estado.lineas))} en la canasta.`;

// ---- El control de cantidad de cada ficha ------------------------------------
// Como frontend/src/pedido/ControlCantidad.jsx, con el mismo HTML y las
// mismas clases. Sin nada pedido solo se ve el +; al usarlo se abre en
// quitar, la cuenta y sumar. La cuenta es un campo: para llevarse veinte
// panes nadie quiere pulsar veinte veces.
//
// Lo que viene en tamaños recibe el nombre y el precio del tamaño elegido
// ("Pan de yuca grande"), y cada tamaño es su propia línea de la canasta.
// Es un <div> con atributo (como la ficha) para que el HTML quede igual.
@Component({
  selector: 'div[app-control-cantidad]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [Icono],
  templateUrl: './control-cantidad.html',
  styleUrl: './control-cantidad.css',
  host: { class: 'card-cantidad', '[class.is-lleno]': 'n() > 0' },
})
export class ControlCantidad {
  readonly nombre = input.required<string>();
  readonly precio = input.required<number>();
  // Cuánto queda hoy de este producto: la tienda no deja pedir más. Sin dato,
  // el tope de siempre; la base vuelve a mirarlo al confirmar.
  readonly quedan = input<number | null>(null);

  private readonly pedido = inject(PedidoService);
  private readonly canasta = inject(CanastaService);
  private readonly avisos = inject(AvisosService);
  private readonly pastilla = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly campo = viewChild.required<ElementRef<HTMLInputElement>>('campo');
  private readonly mas = viewChild.required<ElementRef<HTMLButtonElement>>('mas');
  private readonly golpes = viewChild.required<ElementRef<HTMLElement>>('golpes');

  protected readonly MAX = MAX_UNIDADES;
  protected readonly consejoTope = consejoTope;
  protected readonly id = computed(() => idDe(this.nombre()));
  protected readonly n = computed(() => cantidadDe(this.pedido.lineas(), this.id()));
  // El tope real: el de siempre o lo que queda hoy, lo que sea menos.
  protected readonly limite = computed(() => Math.max(0, Math.min(MAX_UNIDADES, this.quedan() ?? MAX_UNIDADES)));
  protected readonly tope = computed(() => (this.limite() < MAX_UNIDADES ? this.n() >= this.limite() : enTope(this.n())));
  // Se tecleó algo que no es un número ("-3", "abc"): se avisa al salir.
  private raro = false;
  // Lo que se está tecleando vive aparte y no se corrige hasta salir del
  // campo: corregirlo al vuelo impediría escribir un 12 (al pasar por el 1).
  protected readonly tecleado = signal<string | null>(null);
  // Al agregar, el + pasa a una palomita un instante (solo aspecto).
  protected readonly agregado = signal(false);
  private reloj?: ReturnType<typeof setTimeout>;
  private descartar = false;

  constructor() {
    // Esta ficha se apunta para que deshacer le pueda devolver el foco a su +.
    const soltar = this.canasta.registrarFicha({
      coincide: (otro) => this.id() === otro,
      mas: () => this.mas().nativeElement,
    });
    inject(DestroyRef).onDestroy(() => { soltar(); clearTimeout(this.reloj); });
    // El número entra deslizándose cada vez que cambia.
    let era = 0; // la primera vez no se anima (numeroQueEntra no hace nada desde 0)
    afterRenderEffect(() => {
      const n = this.n();
      numeroQueEntra(this.campo().nativeElement, era, n);
      era = n;
    });
  }

  protected alMas(): void {
    // En el tope el + no suma: dice por qué, sin brinco ni destello.
    if (this.tope()) { this.avisos.avisar(this.avisoLimite()); return; }
    const despues = this.pedido.hacer({ tipo: 'agregar', id: this.id(), nombre: this.nombre(), precio: this.precio() });
    soltarGolpe(this.golpes().nativeElement, '+1');
    destellar(this.pastilla);
    this.agregado.set(true);
    clearTimeout(this.reloj);
    this.reloj = setTimeout(() => this.agregado.set(false), 900);
    this.canasta.latir();
    this.avisos.avisar(`${this.nombre()} añadido. ${cuantosQuedan(despues)}`);
  }

  // Por qué no se puede más: lo que queda hoy, o el tope de un pedido.
  private avisoLimite(): string {
    const l = this.limite();
    return l < MAX_UNIDADES ? `Por hoy solo quedan ${l} de ${this.nombre()}.` : avisoTope(this.nombre());
  }

  protected alMenos(): void {
    const n = this.n();
    const seVa = n <= 1;
    const despues = this.pedido.hacer({ tipo: 'cambiar', id: this.id(), nombre: this.nombre(), precio: this.precio(), cantidad: n - 1 });
    soltarGolpe(this.golpes().nativeElement, '−1');
    this.avisos.avisar(seVa
      ? `${this.nombre()} quitado. ${cuantosQuedan(despues)}`
      : `Una unidad menos de ${this.nombre()}. ${cuantosQuedan(despues)}`);
    // El botón recién usado desaparece: el foco pasa al + para no perderse.
    if (seVa) this.mas().nativeElement.focus();
  }

  // Al salir del campo o con Enter se asienta: se recorta al tope, y en cero
  // o en blanco el producto sale de la canasta (y el foco pasa al +, porque
  // el campo se esconde). Devuelve la cantidad en que queda.
  private asentar(texto: string): number {
    const n = this.n();
    const raro = this.raro;
    this.raro = false;
    // En blanco o con algo que no es un número no se quita nada: se queda
    // como estaba y se dice por qué. Para quitarlo están el basurero y el 0.
    if (texto.trim() === '' || raro) {
      if (n > 0) this.avisos.avisar(`Escribe solo números. ${this.nombre()} sigue con ${n}; para quitarlo, usa el basurero o escribe 0.`);
      return n;
    }
    const escrito = parseInt(texto, 10) || 0;
    const pedida = Math.min(escrito, this.limite());
    if (pedida === n) {
      if (escrito > pedida) this.avisos.avisar(this.avisoLimite());
      return n;
    }
    if (pedida <= 0) {
      const despues = this.pedido.hacer({ tipo: 'quitar', id: this.id() });
      this.avisos.avisar(`${this.nombre()} quitado. ${cuantosQuedan(despues)}`);
      this.mas().nativeElement.focus();
      return 0;
    }
    const despues = this.pedido.hacer({ tipo: 'cambiar', id: this.id(), nombre: this.nombre(), precio: this.precio(), cantidad: pedida });
    this.avisos.avisar(escrito > pedida
      ? `${this.avisoLimite()} Quedaron ${pedida} de ${this.nombre()}. ${cuantosQuedan(despues)}`
      : `${pedida} de ${this.nombre()}. ${cuantosQuedan(despues)}`);
    return pedida;
  }

  protected alSalir(): void {
    const texto = this.descartar ? String(this.n()) : (this.tecleado() ?? String(this.n()));
    this.descartar = false;
    this.tecleado.set(null);
    this.asentar(texto);
  }

  // Mientras se teclea solo se limpia lo que no son cifras.
  protected alEscribir(campo: HTMLInputElement): void {
    if (/[^0-9]/.test(campo.value)) this.raro = true;
    const limpio = campo.value.replace(/[^0-9]/g, '').slice(0, 3);
    campo.value = limpio;
    this.tecleado.set(limpio);
  }

  protected alTeclear(e: KeyboardEvent): void {
    // Enter asienta y Escape descarta, los dos sin sacar el foco del campo.
    if (e.key === 'Enter') {
      e.preventDefault();
      // Si queda en cero el foco pasa al +, y ese blur no tiene que volver a
      // asentar lo mismo.
      this.descartar = true;
      const queda = this.asentar(this.tecleado() ?? String(this.n()));
      this.descartar = false;
      this.tecleado.set(queda ? String(queda) : null);
      return;
    }
    if (e.key === 'Escape') { this.tecleado.set(String(this.n())); return; }
    // Las flechas suben y bajan de uno sin tener que borrar y reescribir.
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const ahora = Math.min(parseInt(this.tecleado() ?? String(this.n()), 10) || 0, this.limite());
    const paso = e.key === 'ArrowUp' ? 1 : -1;
    this.raro = false;
    this.tecleado.set(String(Math.max(0, Math.min(ahora + paso, this.limite()))));
  }
}
