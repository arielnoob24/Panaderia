import {
  ChangeDetectionStrategy, Component, ElementRef, Injector, ViewEncapsulation, afterNextRender, computed, effect, inject,
  signal, viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../../../core/auth/auth.service';
import { AvisosService } from '../../../../core/avisos.service';
import { CanastaFijaService } from '../../../../core/cuenta/canasta-fija.service';
import { CatalogoService } from '../../../../core/catalogo/catalogo.service';
import { dinero } from '../../../../core/catalogo/producto';
import {
  EstadoPedido, Linea, avisoTope, enTope, lineaDe, marcaBonita, productos, unidades,
} from '../../../../core/pedido/pedido';
import { PedidoService } from '../../../../core/pedido/pedido.service';
import { BotonLinea, CanastaService } from '../canasta.service';
import { ConfirmarCanasta, PideCuenta } from './hojas';
import { LineaCanasta } from './linea-canasta';

// ---- El panel de la canasta ---------------------------------------------------
// Como frontend/src/pedido/Canasta.jsx, con sus mismas clases: la cabecera con
// el título y la X, la lista, "Tu canasta está vacía" cuando no hay nada,
// vaciar (con pregunta), y el pie con el subtotal, "Ir a pagar" y cuándo se
// guardó el pedido en este navegador. Siempre está en la página: el CSS lo
// esconde y lo desliza con is-open. Abrir y cerrar lo hace CanastaService.
//
// Quitar un producto entero (la X, el basurero o el − de la última unidad)
// y vaciar preguntan antes, y después la barra de deshacer da 12 s.
@Component({
  selector: 'app-canasta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [LineaCanasta, ConfirmarCanasta, PideCuenta],
  templateUrl: './canasta.html',
  styleUrl: './canasta.css',
})
export class Canasta {
  protected readonly canasta = inject(CanastaService);
  protected readonly pedido = inject(PedidoService);
  private readonly avisos = inject(AvisosService);
  private readonly catalogo = inject(CatalogoService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  protected readonly auth = inject(AuthService);
  protected readonly fija = inject(CanastaFijaService);

  protected readonly dinero = dinero;
  protected readonly lineas = this.pedido.lineas;
  protected readonly hayAlgo = computed(() => this.lineas().length > 0);
  protected readonly cuantos = computed(() => productos(this.pedido.unidades()));
  // "Tu pedido se guardó hoy a las 14:05 en este navegador." Con la canasta
  // vacía no dice nada: no hay pedido del que hablar.
  protected readonly guardado = computed(() => (this.hayAlgo() ? marcaBonita(this.pedido.guardadoEn()) : ''));

  // Qué línea espera un sí o un no (y de qué botón salió), y si se pregunta por vaciar.
  protected readonly quitando = signal<{ id: string; desde: BotonLinea } | null>(null);
  protected readonly preguntaVaciar = signal(false);
  protected readonly lineaQuitando = computed(() => {
    const q = this.quitando();
    return q ? lineaDe(this.lineas(), q.id) : undefined;
  });
  // Con una hoja arriba, lo de detrás del panel queda inert.
  protected readonly hojaArriba = computed(() => !!this.canasta.pide() || this.preguntaVaciar() || !!this.quitando());

  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly cerrar = viewChild.required<ElementRef<HTMLElement>>('cerrar');
  private readonly titulo = viewChild.required<ElementRef<HTMLElement>>('titulo');
  private readonly vaciar = viewChild.required<ElementRef<HTMLElement>>('vaciar');
  private readonly enviar = viewChild.required<ElementRef<HTMLElement>>('enviar');
  private readonly hojaVaciar = viewChild.required<ConfirmarCanasta>('hojaVaciar');
  private readonly hojaQuitar = viewChild.required<ConfirmarCanasta>('hojaQuitar');
  private readonly hojaCuenta = viewChild.required(PideCuenta);

  constructor() {
    // El panel se apunta en CanastaService, que lo abre y lo cierra.
    effect(() => {
      this.canasta.panel = this.panel().nativeElement;
      this.canasta.cerrarBoton = this.cerrar().nativeElement;
      this.canasta.titulo = this.titulo().nativeElement;
    });
    effect(() => {
      if (this.canasta.abierta()) {
        // Las fotos de las líneas salen del catálogo: se pide si no estaba.
        if (this.hayAlgo()) this.catalogo.cargar();
        return;
      }
      // Una pregunta sin contestar no sobrevive al cierre.
      this.preguntaVaciar.set(false);
      this.quitando.set(null);
    });
  }

  protected foto(nombre: string): string { return this.catalogo.fotoDeLinea(nombre); }

  // Lo que se hace después de pintar: dar el foco a algo que acaba de aparecer.
  private despues(hacer: () => void): void {
    afterNextRender(hacer, { injector: this.injector });
  }

  // ---- Quitar una línea, con pregunta y deshacer ----
  protected pedirQuitar(id: string, desde: BotonLinea): void {
    const l = lineaDe(this.lineas(), id);
    if (!l) return;
    this.quitando.set({ id, desde });
    this.despues(() => this.hojaQuitar().enfocar()); // el foco empieza en "Cancelar"
    this.avisos.avisar(l.cantidad === 1
      ? `¿Quitar ${l.nombre} de la canasta?`
      : `¿Quitar las ${l.cantidad} unidades de ${l.nombre} de la canasta?`);
  }

  protected noQuitar(): void {
    const q = this.quitando();
    if (!q) return;
    const nombre = this.lineaQuitando()?.nombre;
    this.quitando.set(null);
    // De vuelta al botón del que salió la pregunta.
    this.canasta.enfocarLinea(q.id, q.desde);
    this.avisos.avisar(`${nombre || 'El producto'} sigue en la canasta.`);
  }

  protected siQuitar(): void {
    const q = this.quitando();
    const l = this.lineaQuitando();
    this.quitando.set(null);
    if (!q || !l) return;
    const despues = this.pedido.hacer({ tipo: 'quitar', id: q.id });
    this.avisos.avisar(`Quitaste ${l.nombre}. ${productos(unidades(despues.lineas))} en la canasta.`);
    // La línea ya no existe: el foco pasa a "Deshacer", que acaba de aparecer.
    this.despues(() => this.canasta.deshacerBoton?.focus());
  }

  // El + y el − de una línea dicen cómo queda. El foco se queda en el botón.
  private decirComoQueda(despues: EstadoPedido, id: string, nombre: string): void {
    const queda = lineaDe(despues.lineas, id)?.cantidad;
    this.avisos.avisar(`${queda} de ${nombre}. ${productos(unidades(despues.lineas))} en la canasta.`);
  }

  protected alMenos(id: string, l: Linea): void {
    if (l.cantidad === 1) { this.pedirQuitar(id, 'menos'); return; }
    this.decirComoQueda(this.pedido.hacer({ tipo: 'cambiar', id, cantidad: l.cantidad - 1 }), id, l.nombre);
  }

  protected alMas(id: string, l: Linea): void {
    // En el tope no suma: dice por qué (el botón lleva aria-disabled).
    if (enTope(l.cantidad)) { this.avisos.avisar(avisoTope(l.nombre)); return; }
    this.decirComoQueda(this.pedido.hacer({ tipo: 'agregar', id, nombre: l.nombre, precio: l.precio }), id, l.nombre);
  }

  // ---- Vaciar, con pregunta y deshacer ----
  protected alVaciar(): void {
    this.preguntaVaciar.set(true);
    this.despues(() => this.hojaVaciar().enfocar());
    this.avisos.avisar('¿Vaciar la canasta?');
  }

  protected noVaciar(): void {
    this.preguntaVaciar.set(false);
    this.despues(() => this.vaciar().nativeElement.focus());
  }

  protected siVaciar(): void {
    this.preguntaVaciar.set(false);
    this.pedido.hacer({ tipo: 'vaciar' });
    this.avisos.avisar('Vaciaste la canasta.');
    this.despues(() => this.canasta.deshacerBoton?.focus());
  }

  // ---- Guardar como mi canasta predeterminada (solo con sesión) ----
  protected guardarComoFija(): void {
    this.fija.poner(this.lineas().map(([, l]) => ({ nombre: l.nombre, cantidad: l.cantidad })));
    this.avisos.avisar('Guardaste esta canasta como tu canasta predeterminada. La encuentras en tu cuenta.');
  }

  // ---- Ir a pagar ----
  // Pagar pide una cuenta con el correo verificado (el comprobante va a ese
  // correo). Sin ella sale la hoja de "Inicia sesión para pagar" dentro de la
  // canasta. Con ella, la canasta se cierra y se va a /confirmar; si ya se
  // estaba ahí ("Editar la canasta"), solo se cierra.
  protected irAPagar(): void {
    if (!this.hayAlgo()) return;
    if (this.auth.dentro()) {
      const yaAhi = this.router.url.split('?')[0] === '/confirmar';
      this.canasta.cerrar(yaAhi);
      if (!yaAhi) this.router.navigate(['/confirmar']);
      return;
    }
    this.canasta.pide.set({ tiene: this.auth.hayCuenta() });
    this.despues(() => this.hojaCuenta().enfocar());
  }

  protected volverDePide(): void {
    this.canasta.pide.set(null);
    this.despues(() => this.enviar().nativeElement.focus());
  }

  // "Ver la vitrina" lleva al catálogo entero, que deja el foco en su título.
  protected verVitrina(): void {
    this.canasta.cerrar(false);
    this.router.navigate(['/tienda'], { state: { entrar: true } });
  }
}
