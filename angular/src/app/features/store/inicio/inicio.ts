import {
  AfterViewInit, ChangeDetectionStrategy, Component, DestroyRef, ElementRef, ViewEncapsulation,
  computed, inject, signal, viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { CATEGORIAS } from '../../../core/catalogo/producto';
import { Horario, horarioDeHoy } from '../../../core/horario';
import { VistaService } from '../../../core/vista.service';
import { FondoDibujo } from '../../../shared/fondo-dibujo/fondo-dibujo';
import { FotoEnArco } from '../../../shared/foto-en-arco/foto-en-arco';
import { Icono, iconoDeCategoria } from '../../../shared/icono/icono';
import { TextoOla } from '../../../shared/texto-ola/texto-ola';

const FECHA = new Intl.DateTimeFormat('es-EC', { weekday: 'long', day: 'numeric', month: 'long' });

// Lo mismo que dirá Contáctanos, con las palabras de la cabecera de periódico.
function estadoDeHoy({ festivo, abierto, antesDeAbrir, abre, cierra }: Horario): string {
  if (festivo) return 'Cerrado · día festivo';
  if (abierto) return `Abierto · hasta las ${cierra}`;
  if (antesDeAbrir) return `Cerrado · abre a las ${abre}`;
  return 'Cerrado · abre mañana';
}

// ---- "/": el inicio ------------------------------------------------------
// Migración de frontend/src/vistas/Inicio.jsx (con Hero.jsx, Cinta.jsx y
// CabeceraPeriodico.jsx): la portada y la cinta de categorías, y nada más.
// A la tienda se llega con "Nuestros panes", la cinta o el menú.
@Component({
  selector: 'app-inicio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Sin encapsulación: inicio.css es copia del CSS del sitio React, tal cual.
  encapsulation: ViewEncapsulation.None,
  imports: [RouterLink, FondoDibujo, FotoEnArco, Icono, TextoOla],
  templateUrl: './inicio.html',
  styleUrl: './inicio.css',
})
export class Inicio implements AfterViewInit {
  private readonly vista = inject(VistaService);
  private readonly titulo = viewChild.required<ElementRef<HTMLElement>>('titulo');

  protected readonly categorias = CATEGORIAS;
  protected readonly iconoDeCategoria = iconoDeCategoria;

  // El reloj de la cabecera: se pone al día cada minuto, así a medianoche
  // cambian la fecha y el estado a la vez.
  private readonly ahora = signal(new Date());
  protected readonly horario = computed(() => horarioDeHoy(this.ahora()));
  protected readonly estado = computed(() => estadoDeHoy(this.horario()));
  // "Sábado, 5 de diciembre": Intl lo da en minúscula; aquí va al principio.
  protected readonly hoyEnLetra = computed(() => {
    const texto = FECHA.format(this.ahora());
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  });
  protected readonly hoyEnCifras = computed(() => {
    const f = this.ahora();
    return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
  });

  constructor() {
    const reloj = setInterval(() => this.ahora.set(new Date()), 60_000);
    inject(DestroyRef).onDestroy(() => clearInterval(reloj));
  }

  ngAfterViewInit(): void {
    this.vista.entrar('El Tradicional | Panadería & Pastelería', this.titulo().nativeElement);
  }
}
