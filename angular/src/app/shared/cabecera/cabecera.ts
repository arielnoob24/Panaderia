import { ChangeDetectionStrategy, Component, ElementRef, signal, viewChild } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

// ---- La cabecera de la tienda ------------------------------------------
// Logo, menú (Inicio, Nosotros, Tienda, Contáctanos) y el botón del menú del
// teléfono. Es la migración de frontend/src/comun/Cabecera.jsx, con las
// mismas clases CSS (están en src/styles.css):
//  - gana sombra al bajar 40 px (is-pegada) y una línea ámbar sobre las
//    bandas oscuras (is-sobre-oscuro);
//  - la opción de la página actual lleva aria-current="page" y la pastilla;
//  - el menú del teléfono se cierra con Escape, con un clic fuera o al
//    agrandar la ventana, y al abrirlo el foco va a su primer enlace.
// La cuenta y la canasta las pone el marco de la tienda en .nav-acciones.
@Component({
  selector: 'app-cabecera',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './cabecera.html',
  host: {
    '(window:scroll)': 'mirarScroll()',
    '(window:resize)': 'alCambiarTamano()',
    '(document:keydown.escape)': 'alPulsarEscape()',
    '(document:click)': 'plegarSiEsFuera($event)',
    '(document:focusin)': 'plegarSiEsFuera($event)',
  },
})
export class Cabecera {
  // El estado de la barra, en señales: la vista se actualiza sola.
  protected readonly pegada = signal(false);
  protected readonly sobreOscuro = signal(false);
  protected readonly menuAbierto = signal(false);

  private readonly cabecera = viewChild.required<ElementRef<HTMLElement>>('cabecera');
  private readonly nav = viewChild.required<ElementRef<HTMLElement>>('nav');
  private readonly botonMenu = viewChild.required<ElementRef<HTMLButtonElement>>('botonMenu');
  private readonly primerEnlace = viewChild.required<ElementRef<HTMLAnchorElement>>('primerEnlace');

  // Sombra al bajar, y línea ámbar si una banda oscura pasa por detrás.
  protected mirarScroll(): void {
    const alto = this.cabecera().nativeElement.getBoundingClientRect().height;
    const tapando = Array.from(document.querySelectorAll('.banda-oscura')).some((banda) => {
      const r = banda.getBoundingClientRect();
      return r.top < alto && r.bottom > 0;
    });
    this.pegada.set(window.scrollY > 40);
    this.sobreOscuro.set(tapando);
  }

  protected alPulsarMenu(): void {
    if (this.menuAbierto()) {
      this.cerrarMenu();
      return;
    }
    this.menuAbierto.set(true);
    // El menú aparece con una transición: el foco se da en el cuadro siguiente.
    requestAnimationFrame(() => this.primerEnlace().nativeElement.focus());
  }

  // Pública: la ficha de la cuenta la llama al abrirse.
  cerrarMenu(): void {
    this.menuAbierto.set(false);
  }

  // Escape pliega el menú del teléfono y devuelve el foco a su botón.
  protected alPulsarEscape(): void {
    if (!this.menuAbierto()) return;
    this.cerrarMenu();
    this.botonMenu().nativeElement.focus();
  }

  // Un clic o un foco fuera del menú lo pliega.
  protected plegarSiEsFuera(evento: Event): void {
    if (!this.menuAbierto()) return;
    const destino = evento.target as Node;
    if (this.nav().nativeElement.contains(destino) || this.botonMenu().nativeElement.contains(destino)) return;
    this.cerrarMenu();
  }

  // En pantalla grande no hay menú del teléfono que tener abierto.
  protected alCambiarTamano(): void {
    if (window.innerWidth > 680) this.cerrarMenu();
  }
}
