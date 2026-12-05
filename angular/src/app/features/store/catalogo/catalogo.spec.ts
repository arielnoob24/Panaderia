import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { App } from '../../../app';
import { routes } from '../../../app.routes';
import { environment } from '../../../../environments/environment';
import { CatalogoService } from '../../../core/catalogo/catalogo.service';

// Tres productos de prueba: dos panes (uno agotado) y un dulce con tamaños.
const PRODUCTOS = [
  { nombre: 'Pan redondo', categoria: 'panes', precio: 0.25, foto: 'assets/img/productos/pan-redondo', alt: 'Pan' },
  { nombre: 'Palanqueta', categoria: 'panes', precio: 0.5, foto: 'assets/img/productos/palanqueta', alt: 'Pan', disponible: false },
  {
    nombre: 'Torta de limón', categoria: 'dulces', precio: 1, foto: 'assets/img/productos/torta', alt: 'Torta',
    tamanos: [{ valor: 'Porción', precio: 1 }, { valor: 'Entera', precio: 8 }],
  },
];

describe('Catálogo (/tienda)', () => {
  let pagina: HTMLElement;

  // Abre la dirección con la app entera y la API respondiendo PRODUCTOS.
  async function abrir(url: string) {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes, withComponentInputBinding()), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(App);
    pagina = fixture.nativeElement as HTMLElement;
    const navegacion = TestBed.inject(Router).navigateByUrl(url);
    // El catálogo se pide antes de mostrar la tienda (resolve de la ruta).
    await vi.waitFor(() => TestBed.inject(HttpTestingController).expectOne(`${environment.apiUrl}/productos`).flush({ productos: PRODUCTOS }));
    await navegacion;
    await fixture.whenStable();
    return fixture;
  }

  const visibles = () =>
    Array.from(pagina.querySelectorAll<HTMLElement>('.product-card:not([hidden]) h3')).map((h) => h.textContent?.trim());

  it('/tienda muestra todo el catálogo, con el aviso de cuántos hay', async () => {
    await abrir('/tienda');
    expect(pagina.querySelector('h1')?.textContent).toBe('Todo el catálogo');
    expect(visibles()).toEqual(['Pan redondo', 'Palanqueta', 'Torta de limón']);
    expect(pagina.querySelector('.vista-cuenta')?.textContent).toBe('Mostrando 3 de 3 productos');
    expect(TestBed.inject(CatalogoService).origen()).toBe('api');
  });

  it('/tienda/panes abre el mismo catálogo con "Filtrar por" en Panes', async () => {
    await abrir('/tienda/panes');
    expect(pagina.querySelector('h1')?.textContent).toBe('Panes');
    expect(visibles()).toEqual(['Pan redondo', 'Palanqueta']);
    expect(pagina.querySelector<HTMLInputElement>('#vista-sub-panes')?.checked).toBe(true);
  });

  it('una categoría que no existe muestra la 404', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/tienda/no-existe');
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent).toContain('No encontramos esta página');
  });

  it('"Solo disponibles" esconde lo agotado, y lo agotado dice que vuelve mañana', async () => {
    const fixture = await abrir('/tienda');
    expect(pagina.querySelector('[data-available="false"] .card-agotado')?.textContent).toBe('Vuelve mañana');
    pagina.querySelector<HTMLInputElement>('#vista-mostrar-solo')!.click();
    fixture.detectChanges();
    expect(visibles()).toEqual(['Pan redondo', 'Torta de limón']);
  });

  it('busca sin tildes ni mayúsculas', async () => {
    const fixture = await abrir('/tienda');
    const busca = pagina.querySelector<HTMLInputElement>('.vista-busca')!;
    busca.value = 'LIMON';
    busca.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(visibles()).toEqual(['Torta de limón']);
  });

  it('el tamaño elegido cambia el precio de la ficha', async () => {
    const fixture = await abrir('/tienda/dulces');
    const ficha = pagina.querySelector<HTMLElement>('[data-category="dulces"]')!;
    expect(ficha.querySelector('.product-bottom strong')?.textContent).toBe('$1.00');
    ficha.querySelector<HTMLInputElement>('input[value="Entera"]')!.click();
    fixture.detectChanges();
    expect(ficha.querySelector('.product-bottom strong')?.textContent).toBe('$8.00');
  });
});
