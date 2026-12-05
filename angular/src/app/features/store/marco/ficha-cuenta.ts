import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, output, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { PedidoGuardado } from '../../../core/almacenamiento/historial';
import { PanelService } from '../../../core/admin/panel.service';
import { AuthService } from '../../../core/auth/auth.service';
import { iniciales } from '../../../core/cuenta/reglas-cuenta';
import { PedidosService } from '../../../core/pedido/pedidos.service';
import { Icono } from '../../../shared/icono/icono';
import { cerrarSesion } from '../../cuenta/comun/salir';

// ---- La cuenta en la cabecera -------------------------------------------------------
// Como frontend/src/cuenta/FichaCuenta.jsx:
//   - Sin sesión es la silueta, y abre una ficha con las dos puertas:
//     "Iniciar sesión" y "Crear cuenta".
//   - Con sesión son las iniciales, y abren una ficha con quién eres, Mis
//     datos, Mis pedidos (N), Mis favoritos, Mi canasta predeterminada,
//     Forma de pago, Panel (solo el personal) y Cerrar sesión.
// Es un botón con aria-expanded; la ficha se recorre con las flechas, Inicio
// y Fin. Escape la cierra y devuelve el foco al círculo; un clic o el foco
// fuera la cierran, y también navegar.
@Component({
  selector: 'app-ficha-cuenta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icono],
  styles: `:host { display: contents; }`,
  host: {
    '(document:click)': 'cerrarSiEsFuera($event)',
    '(document:focusin)': 'cerrarSiEsFuera($event)',
    '(document:keydown.escape)': 'alEscape()',
  },
  templateUrl: './ficha-cuenta.html',
})
export class FichaCuenta {
  protected readonly auth = inject(AuthService);
  protected readonly panel = inject(PanelService);
  private readonly pedidos = inject(PedidosService);
  private readonly router = inject(Router);
  private readonly salir = cerrarSesion();
  // Abrir la ficha pliega el menú del teléfono: no caben los dos.
  readonly alAbrir = output<void>();

  protected readonly abierta = signal(false);
  protected readonly cuantos = signal(0);
  protected readonly iniciales = computed(() => iniciales(this.auth.cuenta()?.nombre ?? ''));
  protected readonly ruta = toSignal(
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map(() => this.router.url.split(/[?#]/)[0])),
    { initialValue: this.router.url.split(/[?#]/)[0] },
  );

  private readonly boton = viewChild.required<ElementRef<HTMLButtonElement>>('boton');
  private readonly ficha = viewChild.required<ElementRef<HTMLElement>>('ficha');

  constructor() {
    // Navegar cierra la ficha: lo que enseñaba era para la vista de antes.
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => this.abierta.set(false));
  }

  protected actual(a: string): 'page' | null {
    return this.ruta() === a ? 'page' : null;
  }

  private abrir(): void {
    this.abierta.set(true);
    this.alAbrir.emit();
    // El número de pedidos se vuelve a leer: puede haberse pagado uno.
    const correo = this.auth.cuenta()?.correo;
    if (correo) void this.pedidos.deLaCuenta(correo).then((p: PedidoGuardado[]) => this.cuantos.set(p.length));
  }

  protected alPulsar(): void {
    if (this.abierta()) this.abierta.set(false);
    else this.abrir();
  }

  private opciones(): HTMLElement[] {
    return [...this.ficha().nativeElement.querySelectorAll<HTMLElement>('a, button')];
  }

  private irA(i: number): void {
    const lista = this.opciones();
    if (lista.length) lista[(i + lista.length) % lista.length].focus();
  }

  protected alTeclearBoton(e: KeyboardEvent): void {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    if (!this.abierta()) this.abrir();
    // La ficha se hace visible al pintarse: el foco, en el cuadro siguiente.
    const primero = e.key === 'ArrowDown';
    requestAnimationFrame(() => this.irA(primero ? 0 : -1));
  }

  protected alTeclearFicha(e: KeyboardEvent): void {
    const lista = this.opciones();
    const i = lista.indexOf(document.activeElement as HTMLElement);
    const teclas: Record<string, () => void> = {
      ArrowDown: () => this.irA(i === -1 ? 0 : i + 1),
      ArrowUp: () => this.irA(i === -1 ? -1 : i - 1),
      Home: () => this.irA(0),
      End: () => this.irA(-1),
    };
    if (!teclas[e.key]) return;
    e.preventDefault();
    teclas[e.key]();
  }

  // Elegir la vista en la que ya se está no cambia de vista, y el foco se
  // quedaría en la ficha escondida: vuelve al círculo.
  protected alElegir(a: string): void {
    this.abierta.set(false);
    if (this.ruta() === a) this.boton().nativeElement.focus();
  }

  protected alSalir(): void {
    this.abierta.set(false);
    // Si no hay vista nueva que se lleve el foco (ya se estaba en la
    // portada), va al círculo, que ahora es la silueta.
    if (!this.salir()) requestAnimationFrame(() => this.boton().nativeElement.focus());
  }

  protected cerrarSiEsFuera(e: Event): void {
    if (!this.abierta()) return;
    const t = e.target as Node;
    if (this.boton().nativeElement.contains(t) || this.ficha().nativeElement.contains(t)) return;
    this.abierta.set(false);
  }

  protected alEscape(): void {
    if (!this.abierta()) return;
    this.abierta.set(false);
    this.boton().nativeElement.focus();
  }
}
