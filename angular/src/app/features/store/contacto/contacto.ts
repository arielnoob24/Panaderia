import {
  AfterViewInit, ChangeDetectionStrategy, Component, DestroyRef, ElementRef, ViewEncapsulation,
  Injector, afterNextRender, effect, inject, signal, viewChild,
} from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { fechaFeriado, proximosFeriados } from '../../../core/horario';
import { HorarioService } from '../../../core/horario.service';
import { VistaService } from '../../../core/vista.service';
import { AvisosLocal } from '../../../shared/avisos-local/avisos-local';
import { Contactos } from '../../../shared/contactos/contactos';
import { EstadoAbierto } from '../../../shared/estado-abierto/estado-abierto';
import { FondoDibujo } from '../../../shared/fondo-dibujo/fondo-dibujo';
import { Icono } from '../../../shared/icono/icono';
import { Sello } from '../../../shared/sello/sello';
import { TextoOla } from '../../../shared/texto-ola/texto-ola';

// Las dos filas del horario y qué días cubre cada una (0 es domingo).
const HORARIO = [
  { dias: [1, 2, 3, 4, 5], rotulo: 'Lun — Vie', horas: '08:00 — 20:00' },
  { dias: [0, 6], rotulo: 'Sáb — Dom', horas: '09:00 — 21:00' },
];
const MAPA = 'https://www.google.com/maps/dir/?api=1&destination=-1.004033,-77.812690';
// El mapa de Google sin clave: no pide cuenta ni tarjeta.
const MAPA_EMBEBIDO = 'https://maps.google.com/maps?q=-1.004033,-77.812690&z=17&output=embed';

// ---- "/contacto": dónde estamos -----------------------------------------------------
// Migración de frontend/src/vistas/Contacto.jsx: la dirección y el botón
// del mapa, el mapa embebido, el horario con el día de hoy y los avisos del
// local, y cómo escribirnos.
@Component({
  selector: 'app-contacto',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Sin encapsulación: contacto.css es copia del CSS del sitio React.
  encapsulation: ViewEncapsulation.None,
  imports: [AvisosLocal, Contactos, EstadoAbierto, FondoDibujo, Icono, Sello, TextoOla],
  templateUrl: './contacto.html',
  styleUrl: './contacto.css',
})
export class Contacto implements AfterViewInit {
  private readonly vista = inject(VistaService);
  private readonly injector = inject(Injector);
  private readonly titulo = viewChild.required<ElementRef<HTMLElement>>('titulo');
  private readonly marco = viewChild.required<ElementRef<HTMLElement>>('marco');

  protected readonly hoy = inject(HorarioService).hoy;
  protected readonly filas = HORARIO;
  protected readonly mapa = MAPA;
  // Una dirección fija y conocida: se marca como segura para el iframe.
  protected readonly mapaEmbebido = inject(DomSanitizer).bypassSecurityTrustResourceUrl(MAPA_EMBEBIDO);

  // El mapa no captura el desplazamiento: el iframe no recibe el puntero
  // hasta hacer clic en el marco, y se suelta al salir el puntero (ratón o
  // lápiz), al tocar fuera o al desplazar la página.
  protected readonly mapaActivo = signal(false);
  // El iframe no existe hasta el primer toque: no se descarga Google al abrir.
  protected readonly mapaCargado = signal(false);
  protected readonly feriados = proximosFeriados(3);
  protected readonly fechaFeriado = fechaFeriado;

  protected activarMapa(): void {
    const recien = !this.mapaCargado();
    this.mapaCargado.set(true);
    this.mapaActivo.set(true);
    // El botón que se tocó ya no existe: el foco va al mapa, no al inicio.
    if (recien) afterNextRender(() => this.marco().nativeElement.querySelector('iframe')?.focus(), { injector: this.injector });
  }

  constructor() {
    const fuera = (e: PointerEvent) => {
      if (!this.marco().nativeElement.contains(e.target as Node)) this.mapaActivo.set(false);
    };
    const suelta = () => this.mapaActivo.set(false);
    effect((limpiar) => {
      if (!this.mapaActivo()) return;
      document.addEventListener('pointerdown', fuera);
      window.addEventListener('scroll', suelta, { passive: true });
      limpiar(() => {
        document.removeEventListener('pointerdown', fuera);
        window.removeEventListener('scroll', suelta);
      });
    });
    inject(DestroyRef).onDestroy(suelta);
  }

  protected salir(e: PointerEvent): void {
    if (e.pointerType !== 'touch') this.mapaActivo.set(false);
  }

  ngAfterViewInit(): void {
    this.vista.entrar('Visítanos | El Tradicional', this.titulo().nativeElement);
  }
}
