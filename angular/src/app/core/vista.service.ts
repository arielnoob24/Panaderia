import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';

// ---- Lo que hace cada página al entrar (WCAG 2.4.2 y 2.4.3) -------------
// Como frontend/src/comun/useVista.js: el título de la pestaña, arriba del
// todo y el foco en su h1, que el lector de pantalla lee y así dice adónde
// se llegó. La primera página que se abre no mueve nada: el foco y el
// desplazamiento son los del navegador, como en cualquier página que carga.
@Injectable({ providedIn: 'root' })
export class VistaService {
  private readonly titulo = inject(Title);
  private primera = true;

  entrar(titulo: string, h1: HTMLElement): void {
    this.titulo.setTitle(titulo);
    if (this.primera) {
      this.primera = false;
      return;
    }
    // 'instant': html lleva scroll-behavior: smooth, y la página nueva no
    // tiene que llegar deslizándose desde donde estaba la anterior.
    window.scrollTo({ top: 0, behavior: 'instant' });
    h1.focus({ preventScroll: true });
  }

  // Cambiar solo el título (otra categoría dentro de la misma tienda).
  ponerTitulo(titulo: string): void {
    this.titulo.setTitle(titulo);
  }
}
