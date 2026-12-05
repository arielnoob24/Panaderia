import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { CatalogoService } from './catalogo.service';
import { leerCatalogo, normalizar, revisar } from './reglas';

const PAN = { nombre: 'Pan redondo', categoria: 'panes', precio: 0.25, foto: 'assets/img/productos/pan-redondo', alt: 'Pan redondo' };

describe('Reglas del catálogo', () => {
  it('normalizar rellena lo que falta con su valor de siempre', () => {
    const p = normalizar(PAN);
    expect(p.disponible).toBe(true);
    expect(p.destacado).toBe(false);
    expect(p.tamanos).toEqual([]);
    expect(p.etiqueta).toBeNull();
  });

  it('revisar rechaza lo mal escrito, con el nombre del producto', () => {
    expect(() => revisar({ ...PAN, alt: '' }, 0)).toThrow('a "Pan redondo" le falta el texto alternativo');
    expect(() => revisar({ ...PAN, foto: 'assets/img/productos/pan.jpg' }, 0)).toThrow('lleva extensión');
    expect(() => revisar({ ...PAN, precio: -1 }, 0)).toThrow('no tiene un precio válido');
    // El precio de la ficha tiene que ser el del primer tamaño.
    expect(() => revisar({ ...PAN, tamanos: [{ valor: 'Grande', precio: 1 }] }, 0)).toThrow('no es el del primer tamaño');
  });

  it('leerCatalogo acepta { productos: [...] } y rechaza una lista vacía', () => {
    expect(leerCatalogo({ productos: [PAN] }, 'La API')).toHaveLength(1);
    expect(() => leerCatalogo({ productos: [] }, 'La API')).toThrow('La API no trae ningún producto');
  });
});

describe('CatalogoService', () => {
  let servicio: CatalogoService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    servicio = TestBed.inject(CatalogoService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('pide GET /productos a la API publicada y usa lo que responde', async () => {
    const carga = servicio.cargar();
    http.expectOne(`${environment.apiUrl}/productos`).flush({ productos: [PAN] });
    await carga;
    expect(servicio.origen()).toBe('api');
    expect(servicio.productos().map((p) => p.nombre)).toEqual(['Pan redondo']);
  });

  it('si la API falla, usa la copia de data/productos.json', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const carga = servicio.cargar();
    http.expectOne(`${environment.apiUrl}/productos`).flush({ error: 'caída' }, { status: 503, statusText: 'Service Unavailable' });
    await carga;
    expect(servicio.origen()).toBe('respaldo');
    expect(servicio.productos().length).toBe(30);
    expect(servicio.error()).toBeNull();
  });

  it('pide el catálogo una sola vez', async () => {
    const a = servicio.cargar();
    const b = servicio.cargar();
    http.expectOne(`${environment.apiUrl}/productos`).flush({ productos: [PAN] });
    await Promise.all([a, b]);
    expect(a).toBe(b);
  });
});
