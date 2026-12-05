import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { App } from '../../../app';
import { routes } from '../../../app.routes';
import { environment } from '../../../../environments/environment';
import { CLAVE_PEDIDO } from '../../../core/pedido/pedido';

const PRODUCTOS = [
  { nombre: 'Pan redondo', categoria: 'panes', precio: 0.25, foto: 'assets/img/productos/pan-redondo', alt: 'Pan' },
  {
    nombre: 'Torta de limón', categoria: 'dulces', precio: 1, foto: 'assets/img/productos/torta', alt: 'Torta',
    tamanos: [{ valor: 'Porción', precio: 1 }, { valor: 'Entera', precio: 8 }],
  },
];

describe('La canasta', () => {
  let fixture: ComponentFixture<App>;
  let pagina: HTMLElement;

  beforeEach(async () => {
    localStorage.removeItem(CLAVE_PEDIDO);
    TestBed.configureTestingModule({
      providers: [provideRouter(routes, withComponentInputBinding()), provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(App);
    pagina = fixture.nativeElement as HTMLElement;
    const navegacion = TestBed.inject(Router).navigateByUrl('/tienda');
    await vi.waitFor(() => TestBed.inject(HttpTestingController).expectOne(`${environment.apiUrl}/productos`).flush({ productos: PRODUCTOS }));
    await navegacion;
    await fixture.whenStable();
  });

  afterEach(() => localStorage.removeItem(CLAVE_PEDIDO));

  const $ = <T extends HTMLElement = HTMLElement>(sel: string) => pagina.querySelector<T>(sel)!;
  const pulsar = async (el: HTMLElement) => { el.click(); await fixture.whenStable(); };
  const ficha = (nombre: string) =>
    Array.from(pagina.querySelectorAll<HTMLElement>('.product-card')).find((f) => f.querySelector('h3')?.textContent === nombre)!;
  const boton = () => $('.floating-whatsapp.is-canasta');

  it('el + de la ficha añade, abre el "− n +" y cuenta en el botón', async () => {
    expect(boton().getAttribute('aria-label')).toBe('Ver la canasta, vacía');
    await pulsar(ficha('Pan redondo').querySelector<HTMLElement>('.card-mas')!);
    await pulsar(ficha('Pan redondo').querySelector<HTMLElement>('.card-mas')!);
    const control = ficha('Pan redondo').querySelector<HTMLElement>('.card-cantidad')!;
    expect(control.classList).toContain('is-lleno');
    expect(control.querySelector<HTMLInputElement>('.card-numero')!.value).toBe('2');
    expect(boton().getAttribute('aria-label')).toBe('Ver la canasta, 2 productos');
    // Y queda en localStorage, con la clave del sitio React.
    expect(JSON.parse(localStorage.getItem(CLAVE_PEDIDO)!).lineas[0]).toMatchObject({ nombre: 'Pan redondo', cantidad: 2 });
  });

  it('cada tamaño es su propia línea, con su nombre y su precio', async () => {
    const torta = ficha('Torta de limón');
    torta.querySelectorAll<HTMLInputElement>('.tamano-input')[1].click();
    await fixture.whenStable();
    await pulsar(torta.querySelector<HTMLElement>('.card-mas')!);
    await pulsar(boton());
    expect($('.canasta-linea h3').textContent).toBe('Torta de limón Entera');
    expect($('.canasta-total strong').textContent).toBe('$8.00');
  });

  it('quitar pregunta antes, y después se puede deshacer', async () => {
    await pulsar(ficha('Pan redondo').querySelector<HTMLElement>('.card-mas')!);
    await pulsar(boton());
    expect($('.canasta-panel').classList).toContain('is-open');
    // Con una unidad, el − es el basurero y pregunta.
    await pulsar($('.canasta-linea [data-menos]'));
    expect($('#confirmar-quitar-titulo').textContent).toBe('¿Quitar Pan redondo?');
    expect($<HTMLElement>('.confirmar-vaciar:not([hidden])')).not.toBeNull();
    await pulsar($('.canasta-quitar-si'));
    expect(pagina.querySelectorAll('.canasta-linea')).toHaveLength(0);
    expect($('.deshacer-texto').textContent).toBe('Quitaste Pan redondo.');
    await pulsar($('.deshacer-boton'));
    expect(pagina.querySelectorAll('.canasta-linea')).toHaveLength(1);
    expect($('.deshacer-barra').hidden).toBe(true);
  });

  it('"Ir a pagar" sin cuenta pide iniciar sesión, y la canasta se queda', async () => {
    await pulsar(ficha('Pan redondo').querySelector<HTMLElement>('.card-mas')!);
    await pulsar(boton());
    await pulsar($('.canasta-enviar'));
    expect($('.pide-cuenta').hidden).toBe(false);
    expect($('.pide-cuenta-principal').textContent?.trim()).toBe('Crear una cuenta');
    await pulsar($('.pide-cuenta-volver'));
    expect($('.pide-cuenta').hidden).toBe(true);
    expect(pagina.querySelectorAll('.canasta-linea')).toHaveLength(1);
  });

  it('abierta, lo de detrás queda inert; al cerrar vuelve', async () => {
    await pulsar(boton());
    expect($('#contenido').inert).toBe(true);
    expect($('.canasta-vacio').hidden).toBe(false);
    await pulsar($('.canasta-cerrar'));
    expect($('#contenido').inert).toBe(false);
    expect($('.canasta-panel').classList).not.toContain('is-open');
  });
});
