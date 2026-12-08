import {
  AfterViewInit, ChangeDetectionStrategy, Component, DOCUMENT, DestroyRef, ElementRef, ViewEncapsulation,
  computed, effect, inject, input, signal, viewChild,
} from '@angular/core';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';
import { AvisosService } from '../../../core/avisos.service';
import { StorageService } from '../../../core/almacenamiento/storage.service';
import { CatalogoService } from '../../../core/catalogo/catalogo.service';
import { CATEGORIAS, Producto, dinero, fraseCategoria, nombreCategoria } from '../../../core/catalogo/producto';
import { VistaService } from '../../../core/vista.service';
import { FondoDibujo } from '../../../shared/fondo-dibujo/fondo-dibujo';
import { Icono, iconoDeCategoria } from '../../../shared/icono/icono';
import { TextoOla } from '../../../shared/texto-ola/texto-ola';
import { FichaProducto } from './ficha-producto/ficha-producto';
import { OpcionOrden, OrdenarPor } from './ordenar-por/ordenar-por';

const ORDENES: OpcionOrden[] = [
  ['recomendados', 'Recomendados'],
  ['precio-asc', 'Precio: de menor a mayor', 'asc'],
  ['precio-desc', 'Precio: de mayor a menor', 'desc'],
  ['nombre', 'Nombre: de la A a la Z', 'asc'],
];

// Ordenar no cambia cuántos se ven: se anuncia el orden puesto.
const ORDEN_DICHO: Record<string, string> = {
  recomendados: 'Ordenado como lo recomendamos.',
  'precio-asc': 'Ordenado por precio, de menor a mayor.',
  'precio-desc': 'Ordenado por precio, de mayor a menor.',
  nombre: 'Ordenado por nombre, de la A a la Z.',
};

const TITULO_CATALOGO = 'Todo el catálogo';
// Lo que se recuerda en la pestaña (sessionStorage), con el mismo nombre y
// la misma forma que en el sitio React.
const CLAVE_VISTA = 'eltradicional-vista';
const VISTA = 'catalogo';
// Lo que se espera tras la última tecla para decir cuántos hay.
const ESPERA_BUSQUEDA = 400;

// Se busca sin tildes ni mayúsculas: quien escribe "limon" quiere el de limón.
const plano = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

interface VistaRecordada {
  categoria?: string;
  orden?: string;
  soloDisponibles?: boolean;
}

// ---- "/tienda" y "/tienda/:categoria": el catálogo ------------------------
// Migración de frontend/src/catalogo/Catalogo.jsx y VistaCabeza.jsx. Es una
// sola vista: cambiar de categoría no la vuelve a crear, solo cambia
// "Filtrar por", el título y las fichas que se ven. La categoría la dice la
// dirección (el input "categoria" sale de la ruta).
@Component({
  selector: 'app-catalogo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Sin encapsulación: catalogo.css es copia del CSS del sitio React.
  encapsulation: ViewEncapsulation.None,
  imports: [FondoDibujo, Icono, TextoOla, OrdenarPor, FichaProducto],
  templateUrl: './catalogo.html',
  styleUrl: './catalogo.css',
})
export class Catalogo implements AfterViewInit {
  readonly categoria = input<string>();

  private readonly catalogo = inject(CatalogoService);
  // Sin la API, el catálogo sale del respaldo: puede decir "disponible" a
  // algo agotado. Se avisa, y pagar espera a que vuelva (ver confirmar).
  protected readonly sinConexion = computed(() => this.catalogo.origen() === 'respaldo');
  protected readonly reintentando = signal(false);
  protected async reintentar(): Promise<void> {
    this.reintentando.set(true);
    await this.catalogo.reintentar();
    this.reintentando.set(false);
    this.avisos.avisar(this.sinConexion() ? 'Todavía sin conexión con el catálogo.' : 'Catálogo al día.');
  }
  private readonly avisos = inject(AvisosService);
  private readonly almacen = inject(StorageService);
  private readonly vista = inject(VistaService);
  private readonly router = inject(Router);
  private readonly tituloRef = viewChild.required<ElementRef<HTMLElement>>('tituloH1');
  private readonly cuadricula = viewChild.required<ElementRef<HTMLElement>>('cuadricula');

  protected readonly ordenes = ORDENES;
  protected readonly iconoDeCategoria = iconoDeCategoria;
  protected readonly filtros = [{ valor: 'todas', texto: 'Todas' }, ...CATEGORIAS.map((c) => ({ valor: c.id, texto: c.nombre }))];
  protected readonly productos = this.catalogo.productos;

  // ---- Lo que se elige ----------------------------------------------------
  protected readonly subcategoria = computed(() => this.categoria() ?? 'todas');
  protected readonly orden = signal('recomendados');
  protected readonly soloDisponibles = signal(false);
  protected readonly busqueda = signal('');
  // El tamaño elegido de cada producto, por nombre. Vive aquí y no en la
  // ficha porque ordenar por precio usa el del tamaño que se ve.
  protected readonly elegidos = signal<Record<string, number>>({});

  // ---- Qué se ve y en qué orden --------------------------------------------
  protected readonly cuadro = computed(() => {
    const productos = this.productos();
    const elegidos = this.elegidos();
    const orden = this.orden();
    const precioDe = (p: Producto) => p.tamanos[elegidos[p.nombre] ?? 0]?.precio ?? p.precio;
    const porOrden = [...productos].sort((a, b) => {
      if (orden === 'precio-asc') return precioDe(a) - precioDe(b);
      if (orden === 'precio-desc') return precioDe(b) - precioDe(a);
      if (orden === 'nombre') return a.nombre.localeCompare(b.nombre, 'es');
      return productos.indexOf(a) - productos.indexOf(b);
    });
    const puesto = new Map(porOrden.map((p, i) => [p, i]));
    const buscado = plano(this.busqueda());
    const sub = this.subcategoria();
    // visibles: cada producto que se ve, con su número entre los que se ven.
    const visibles = new Map<Producto, number>();
    let agotados = 0;
    for (const p of porOrden) {
      const pasa = (!this.soloDisponibles() || p.disponible)
        && (sub === 'todas' || p.categoria === sub)
        && (!buscado || plano(p.nombre).includes(buscado));
      if (!pasa) continue;
      visibles.set(p, visibles.size);
      if (!p.disponible) agotados += 1;
    }
    return { total: productos.length, porOrden, puesto, visibles, agotados };
  });

  // ---- Lo que se dice --------------------------------------------------------
  // Con una categoría puesta, el título y la pestaña dicen cuál.
  private readonly nombreFiltro = computed(() => (this.subcategoria() === 'todas' ? undefined : nombreCategoria(this.subcategoria())));
  protected readonly titulo = computed(() => this.nombreFiltro() ?? TITULO_CATALOGO);
  protected readonly frase = computed(() => fraseCategoria(this.subcategoria()));
  // Cuántos se ven de los que hay: con un filtro, un número suelto no dice si falta algo.
  protected readonly cuenta = computed(() => {
    const { total, visibles } = this.cuadro();
    return `Mostrando ${visibles.size} de ${total} producto${total === 1 ? '' : 's'}`;
  });
  protected readonly vacio = computed(() => {
    if (this.cuadro().visibles.size) return '';
    const b = this.busqueda().trim();
    return b
      ? `No encontramos nada que se llame «${b}». Prueba con otra palabra o quita algún filtro.`
      : 'No hay productos con estos filtros.';
  });
  private readonly anuncio = computed(() => {
    if (this.catalogo.error()) {
      return 'No se pudo cargar el catálogo. Recarga la página; si sigue sin salir, escríbenos y te decimos qué hay hoy.';
    }
    if (this.vacio()) return `${this.cuenta()}. ${this.vacio()}`;
    const { visibles, agotados } = this.cuadro();
    const n = visibles.size;
    const plural = n === 1 ? '' : 's';
    // Llamar "disponible" a lo que está agotado sería mentira.
    const cuantos = agotados
      ? `${n} producto${plural}, ${agotados} agotado${agotados === 1 ? '' : 's'}`
      : `${n} producto${plural} disponible${plural}`;
    const donde = this.subcategoria() === 'todas' ? 'en todo el catálogo' : 'en esta categoría';
    return `${this.cuenta()}. ${cuantos} ${donde}.`;
  });
  // El aviso calla al nacer (lo que trae al nacer el lector no lo lee) y
  // mientras se escribe: habla cuando la búsqueda lleva un momento quieta.
  private readonly hablar = signal(false);
  private readonly busquedaQuieta = signal('');
  protected readonly dicho = computed(() =>
    this.hablar() && this.busquedaQuieta() === this.busqueda() ? this.anuncio() : '');

  // ---- La entrada escalonada de las fichas -----------------------------------
  // Al cambiar el filtro o el orden, las fichas entran en diagonal, como una
  // bandeja que se llena: el retraso depende de la fila más la columna.
  protected readonly entrada = signal<{ columnas: number } | null>(null);
  private relojEntrada: ReturnType<typeof setTimeout> | undefined;

  protected retrasoDiagonal(i: number): number {
    const columnas = this.entrada()?.columnas ?? 1;
    return Math.min((Math.floor(i / columnas) + (i % columnas)) * 40, 320);
  }

  private animarEntrada(): void {
    // Con menos movimiento no hay entrada (matchMedia no existe en las pruebas).
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const plantilla = getComputedStyle(this.cuadricula().nativeElement).gridTemplateColumns;
    const columnas = plantilla && plantilla !== 'none' ? plantilla.split(' ').filter(Boolean).length : 1;
    this.entrada.set({ columnas: columnas || 1 });
    // 780 ms es lo que tarda la última ficha en llegar.
    clearTimeout(this.relojEntrada);
    this.relojEntrada = setTimeout(() => this.entrada.set(null), 780);
  }

  constructor() {
    const destruir = inject(DestroyRef);
    const documento = inject(DOCUMENT);

    // El orden y "solo disponibles" que se recuerdan en la pestaña, si son
    // de esta vista. Se comprueban: es un dato del navegador y se puede editar.
    const antes = this.almacen.leerPestana<VistaRecordada>(CLAVE_VISTA);
    if (antes?.categoria === VISTA) {
      if (ORDENES.some(([v]) => v === antes.orden)) this.orden.set(antes.orden!);
      this.soloDisponibles.set(antes.soloDisponibles === true);
    }
    // Se apunta en cada cambio, no al salir: de la página se sale cerrándola.
    effect(() => {
      this.almacen.guardarPestana(CLAVE_VISTA, {
        categoria: VISTA, orden: this.orden(), soloDisponibles: this.soloDisponibles(), subcategoria: this.subcategoria(),
      });
    });
    // El título de la pestaña sigue a la categoría.
    effect(() => {
      const filtro = this.nombreFiltro();
      this.vista.ponerTitulo(filtro ? `${filtro} · Catálogo | El Tradicional` : `${TITULO_CATALOGO} | El Tradicional`);
    });
    // La búsqueda "quieta": la misma, un momento después de la última tecla.
    effect((alLimpiar) => {
      const texto = this.busqueda();
      const reloj = setTimeout(() => this.busquedaQuieta.set(texto), ESPERA_BUSQUEDA);
      alLimpiar(() => clearTimeout(reloj));
    });
    const relojHablar = setTimeout(() => this.hablar.set(true), 150);

    // body.is-vista: el CSS le da a la tienda su margen bajo la cabecera.
    documento.body.classList.add('is-vista');

    // Ya dentro de la tienda: entrar con un enlace a otra categoría (menú,
    // cinta) la deja limpia, sube y pone el foco en el título; Atrás y
    // Adelante entre categorías solo llevan el foco al título. La primera
    // navegación es la que creó la vista: esa la atiende ngAfterViewInit.
    let vuelta = false;
    let conEnlace = false;
    let primera = true;
    const suscripcion = this.router.events.subscribe((e) => {
      if (e instanceof NavigationStart) {
        vuelta = e.navigationTrigger === 'popstate';
        // El enlace lleva [state]="{ entrar: true }".
        conEnlace = this.router.currentNavigation()?.extras.state?.['entrar'] === true;
      }
      if (!(e instanceof NavigationEnd)) return;
      if (primera) { primera = false; return; }
      const entrar = conEnlace && !vuelta;
      if (!entrar && !vuelta) return;
      if (entrar) {
        this.orden.set('recomendados');
        this.soloDisponibles.set(false);
        this.busqueda.set('');
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
      this.tituloRef().nativeElement.focus({ preventScroll: true });
    });

    destruir.onDestroy(() => {
      suscripcion.unsubscribe();
      clearTimeout(relojHablar);
      clearTimeout(this.relojEntrada);
      documento.body.classList.remove('is-vista');
    });
  }

  ngAfterViewInit(): void {
    const filtro = this.nombreFiltro();
    this.vista.entrar(filtro ? `${filtro} · Catálogo | El Tradicional` : `${TITULO_CATALOGO} | El Tradicional`, this.tituloRef().nativeElement);
  }

  // ---- Lo que se toca --------------------------------------------------------
  // Otra categoría en "Filtrar por" cambia la dirección sin sumar una
  // entrada al historial (replaceUrl), como en React.
  protected alSub(sub: string): void {
    this.animarEntrada();
    void this.router.navigate(sub === 'todas' ? ['/tienda'] : ['/tienda', sub], { replaceUrl: true });
  }

  protected alOrden(valor: string): void {
    this.orden.set(valor);
    this.animarEntrada();
    this.avisos.avisar(ORDEN_DICHO[valor] ?? '');
  }

  protected alSolo(solo: boolean): void {
    this.soloDisponibles.set(solo);
    this.animarEntrada();
  }

  protected alElegir(producto: Producto, i: number): void {
    this.elegidos.update((antes) => ({ ...antes, [producto.nombre]: i }));
    const t = producto.tamanos[i];
    this.avisos.avisar(`${producto.nombre} ${t.valor}, ${dinero(t.precio)}.`);
  }
}
