import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, inject, input, output, signal } from '@angular/core';

// Una opción: [valor, texto, sentido de la flecha ('asc', 'desc' o nada)].
export type OpcionOrden = [string, string, ('asc' | 'desc')?];

// Lo que se escribe seguido para saltar a una opción; pasado este rato sin
// teclear, se empieza de cero (como en un <select>).
const PAUSA_LETRAS = 500;

let siguienteId = 0;

// ---- "Ordenar por": un desplegable propio --------------------------------
// Migración de frontend/src/catalogo/OrdenarPor.jsx. Es el patrón combobox
// de solo selección del APG: el botón (role=combobox) se queda con el foco
// todo el rato y dice con aria-activedescendant qué opción de la lista
// (role=listbox) se está mirando.
//   cerrado: Enter, Espacio o Abajo abren en la elegida; Arriba, Inicio y
//     Fin abren en la de antes, la primera o la última; una letra abre en
//     la que empieza por ella.
//   abierto: Arriba/Abajo, Inicio y Fin recorren; una letra salta; Enter,
//     Espacio o Alt+Arriba eligen y cierran; Escape y Tab cierran sin cambiar.
// Un clic fuera, o el foco que se va, cierra.
@Component({
  selector: 'app-ordenar-por',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet],
  templateUrl: './ordenar-por.html',
  // El propio <app-ordenar-por> es la caja .orden (catalogo.css).
  host: {
    class: 'orden',
    '[class.is-open]': 'abierto()',
    '(document:pointerdown)': 'tocarFuera($event)',
  },
})
export class OrdenarPor {
  readonly opciones = input.required<OpcionOrden[]>();
  readonly valor = input.required<string>();
  readonly rotuloId = input.required<string>();
  readonly cambio = output<string>();

  private readonly caja = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly base = `orden-${++siguienteId}`;
  protected readonly abierto = signal(false);
  // La opción que se está mirando (puntero o flechas), por su índice.
  protected readonly activa = signal(0);
  protected readonly elegida = computed(() => Math.max(0, this.opciones().findIndex(([v]) => v === this.valor())));

  private letras = { texto: '', reloj: 0 as ReturnType<typeof setTimeout> | 0 };

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.letras.reloj));
  }

  protected idDe(i: number): string {
    return `${this.base}-op-${i}`;
  }

  protected abrir(i = this.elegida()): void {
    this.activa.set(i);
    this.abierto.set(true);
  }

  protected cerrar(): void {
    this.abierto.set(false);
  }

  protected alPulsar(): void {
    if (this.abierto()) this.cerrar();
    else this.abrir();
  }

  // Elegir avisa solo si cambia, como el onChange de un <select>.
  protected elegir(i: number): void {
    this.cerrar();
    const [v] = this.opciones()[i];
    if (v !== this.valor()) this.cambio.emit(v);
  }

  // Un toque fuera cierra aunque no se lleve el foco (Safari).
  protected tocarFuera(evento: Event): void {
    if (this.abierto() && !this.caja.nativeElement.contains(evento.target as Node)) this.cerrar();
  }

  // Con el ratón o el lápiz, la opción bajo el puntero es la que se mira.
  protected mirar(evento: PointerEvent, i: number): void {
    if (evento.pointerType === 'mouse' || evento.pointerType === 'pen') this.activa.set(i);
  }

  private limitar(i: number): number {
    return Math.min(this.opciones().length - 1, Math.max(0, i));
  }

  // Una letra salta a la siguiente opción que empieza así; la misma letra
  // repetida va pasando por las que empiezan por ella.
  private buscar(tecla: string): number | undefined {
    const l = this.letras;
    clearTimeout(l.reloj);
    l.texto = (l.texto + tecla).toLowerCase();
    l.reloj = setTimeout(() => (l.texto = ''), PAUSA_LETRAS);
    const opciones = this.opciones();
    const base = this.abierto() ? this.activa() : this.elegida();
    const desde = (inicio: number, busca: string) =>
      opciones.map((_, k) => (inicio + k) % opciones.length).find((k) => opciones[k][1].toLowerCase().startsWith(busca));
    const repetida = [...l.texto].every((c) => c === l.texto[0]);
    if (repetida) return desde(base + 1, l.texto[0]);
    return desde(base, l.texto) ?? desde(base + 1, l.texto.at(-1)!);
  }

  protected alTeclear(e: KeyboardEvent): void {
    const { key, altKey } = e;
    const ultima = this.opciones().length - 1;
    // Lo que se escribe salta (el espacio no: siempre abre o elige).
    if (key.length === 1 && key !== ' ' && !e.ctrlKey && !e.metaKey && !altKey) {
      e.preventDefault();
      const k = this.buscar(key);
      if (k === undefined) return;
      if (this.abierto()) this.activa.set(k);
      else this.abrir(k);
      return;
    }
    clearTimeout(this.letras.reloj);
    this.letras.texto = '';
    if (!this.abierto()) {
      if (key === 'Enter' || key === ' ' || key === 'ArrowDown') { e.preventDefault(); this.abrir(); }
      else if (key === 'ArrowUp') { e.preventDefault(); this.abrir(altKey ? this.elegida() : this.limitar(this.elegida() - 1)); }
      else if (key === 'Home') { e.preventDefault(); this.abrir(0); }
      else if (key === 'End') { e.preventDefault(); this.abrir(ultima); }
      return;
    }
    if (key === 'ArrowDown') { e.preventDefault(); this.activa.set(this.limitar(this.activa() + 1)); }
    else if (key === 'ArrowUp' && altKey) { e.preventDefault(); this.elegir(this.activa()); }
    else if (key === 'ArrowUp') { e.preventDefault(); this.activa.set(this.limitar(this.activa() - 1)); }
    else if (key === 'Home') { e.preventDefault(); this.activa.set(0); }
    else if (key === 'End') { e.preventDefault(); this.activa.set(ultima); }
    else if (key === 'Enter' || key === ' ') { e.preventDefault(); this.elegir(this.activa()); }
    else if (key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.cerrar(); }
    else if (key === 'Tab') this.cerrar(); // Tab sigue su camino
  }
}
