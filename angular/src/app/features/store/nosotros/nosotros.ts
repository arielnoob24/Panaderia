import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, ViewEncapsulation, inject, viewChild } from '@angular/core';
import { VistaService } from '../../../core/vista.service';
import { RouterLink } from '@angular/router';
import { FondoDibujo } from '../../../shared/fondo-dibujo/fondo-dibujo';
import { FotoEnArco } from '../../../shared/foto-en-arco/foto-en-arco';
import { Icono } from '../../../shared/icono/icono';
import { TextoOla } from '../../../shared/texto-ola/texto-ola';

// ---- "/nosotros": la historia -------------------------------------------------------
// Migración de frontend/src/vistas/Nosotros.jsx: la portada en espejo, con
// la foto del amasado en arco a la izquierda y, a la derecha, el texto y los
// tres principios. Cabe en una pantalla sin desplazarse (nosotros.css).
@Component({
  selector: 'app-nosotros',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Sin encapsulación: nosotros.css es copia del CSS del sitio React.
  encapsulation: ViewEncapsulation.None,
  imports: [RouterLink, FondoDibujo, FotoEnArco, Icono, TextoOla],
  templateUrl: './nosotros.html',
  styleUrl: './nosotros.css',
})
export class Nosotros implements AfterViewInit {
  private readonly vista = inject(VistaService);
  private readonly titulo = viewChild.required<ElementRef<HTMLElement>>('titulo');

  ngAfterViewInit(): void {
    this.vista.entrar('Nosotros | El Tradicional', this.titulo().nativeElement);
  }
}
