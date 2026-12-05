import { DestroyRef, Injectable, Injector, afterNextRender, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router } from '@angular/router';
import { filter } from 'rxjs';
import { AvisosService } from '../../../core/avisos.service';
import { Borrado, productos, unidades } from '../../../core/pedido/pedido';
import { PedidoService } from '../../../core/pedido/pedido.service';
import { apagarDetras, cercarTab } from './foco';

// A qué botón de una línea tiene que ir el foco.
export type BotonLinea = 'menos' | 'quitar' | 'mas';

// Cada control de cantidad de una ficha se apunta aquí, para que deshacer
// le pueda devolver el foco a su "+".
interface Ficha { coincide(id: string): boolean; mas(): HTMLElement | undefined; }

// ---- La canasta en pantalla ------------------------------------------------
// Como frontend/src/pedido/CanastaProvider.jsx. El botón de la cabecera, el
// panel, la barra de deshacer y el control de cada ficha viven en sitios
// distintos de la página, pero se pasan el foco entre ellos: aquí está si
// el panel está abierto, dónde está cada uno y adónde va el foco después de
// quitar o de deshacer. El pedido en sí es de PedidoService.
@Injectable({ providedIn: 'root' })
export class CanastaService {
  private readonly pedido = inject(PedidoService);
  private readonly avisos = inject(AvisosService);
  private readonly injector = inject(Injector);

  readonly abierta = signal(false);
  // La hoja de "Inicia sesión para pagar" ({ tiene } o null). Vive aquí
  // porque la barra de deshacer también la mira: mientras está arriba, la
  // barra queda fuera del cerco del foco.
  readonly pide = signal<{ tiene: boolean } | null>(null);
  // El botón de una línea que tiene que recibir el foco en cuanto se pinte.
  readonly focoLinea = signal<{ id: string; que: BotonLinea } | null>(null);

  // Los elementos que se pasan el foco; cada componente apunta el suyo.
  boton?: HTMLElement;
  panel?: HTMLElement;
  cerrarBoton?: HTMLElement;
  titulo?: HTMLElement;
  barra?: HTMLElement;
  deshacerBoton?: HTMLElement;
  private readonly fichas = new Set<Ficha>();
  private ultimoFoco: Element | null = null;

  constructor() {
    // Cambiar de página (un enlace, Atrás o Adelante) con la canasta abierta
    // la cierra antes de que llegue la vista nueva, que se lleva el foco.
    inject(Router).events.pipe(filter((e) => e instanceof NavigationStart), takeUntilDestroyed())
      .subscribe(() => this.cerrar(false));
    // Si la aplicación se desmonta con la canasta abierta (en las pruebas),
    // lo de detrás no se queda apagado.
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('keydown', this.alTeclear);
      document.body.style.overflow = '';
      if (this.panel) apagarDetras(this.panel, false);
    });
  }

  // Abierta: lo de detrás queda inert, la página no se desplaza, el foco va
  // a la X y el tabulador da la vuelta dentro.
  abrir(): void {
    if (this.abierta()) return;
    this.ultimoFoco = document.activeElement;
    this.abierta.set(true);
    document.body.style.overflow = 'hidden';
    if (this.panel) apagarDetras(this.panel, true);
    document.addEventListener('keydown', this.alTeclear);
    afterNextRender(() => this.cerrarBoton?.focus(), { injector: this.injector });
  }

  // Al cerrar, el foco vuelve a donde estaba. Si se cierra por cambiar de
  // página, no: lo toma la vista nueva, y si nadie lo toma va al botón.
  cerrar(devolverFoco = true): void {
    if (!this.abierta()) return;
    this.abierta.set(false);
    this.pide.set(null);
    document.body.style.overflow = '';
    if (this.panel) apagarDetras(this.panel, false);
    document.removeEventListener('keydown', this.alTeclear);
    const antes = this.ultimoFoco;
    if (devolverFoco && antes instanceof HTMLElement && antes.isConnected) {
      antes.focus();
      return;
    }
    afterNextRender(() => {
      const a = document.activeElement;
      if (!a || a === document.body || this.panel?.contains(a)) this.boton?.focus();
    }, { injector: this.injector });
  }

  // Escape cierra; Tab no sale del panel ni de la barra de deshacer. Quien
  // tenga su propio Escape dentro (una hoja que pregunta) lo para antes.
  private readonly alTeclear = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') this.cerrar();
    else if (e.key === 'Tab') cercarTab(e, [this.panel, this.barra]);
  };

  enfocarLinea(id: string | null, que: BotonLinea = 'mas'): void {
    this.focoLinea.set(id ? { id, que } : null);
  }

  registrarFicha(ficha: Ficha): () => void {
    this.fichas.add(ficha);
    return () => this.fichas.delete(ficha);
  }

  private masDeFicha(id: string | undefined): HTMLElement | undefined {
    if (!id) return undefined;
    return [...this.fichas].find((f) => f.coincide(id))?.mas();
  }

  // Al agregar desde una ficha la canasta da un brinco (styles: is-latido).
  // Quitar y volver a poner la clase reinicia la animación.
  latir(): void {
    const b = this.boton;
    if (!b) return;
    b.classList.remove('is-latido');
    void b.offsetWidth;
    b.classList.add('is-latido');
  }

  // Deshacer: lo quitado vuelve y el foco va a su "+" (en el panel, si está
  // abierto; si no, en la ficha), porque la barra se esconde con el foco dentro.
  deshacer(borrado: Borrado | null): void {
    if (!borrado) return;
    const despues = this.pedido.hacer({ tipo: 'reponer' });
    const [id, linea] = borrado.lineas[0];
    const quien = borrado.lineas.length === 1 ? `${linea.nombre} vuelve` : 'Todo vuelve';
    this.avisos.avisar(`${quien} a la canasta. ${productos(unidades(despues.lineas))} en la canasta.`);
    if (this.abierta()) this.enfocarLinea(id, 'mas');
    else this.masDeFicha(id)?.focus();
  }

  // A los 12 s la barra se va sola. Si tenía el foco, se lo pasa al título
  // del panel o al "+" de la ficha de lo quitado, para no dejarlo en el body.
  olvidar(borrado: Borrado | null): void {
    const teniaFoco = !!this.barra?.contains(document.activeElement);
    this.pedido.hacer({ tipo: 'olvidar' });
    if (!teniaFoco) return;
    if (this.abierta()) this.titulo?.focus();
    else this.masDeFicha(borrado?.lineas[0]?.[0])?.focus();
  }
}
