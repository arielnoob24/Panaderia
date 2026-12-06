import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  // Navega y espera a que las páginas (lazy loading) terminen de cargar.
  async function abrir(url: string): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl(url);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('la tienda lleva cabecera, "Saltar al contenido" y <main id="contenido">', async () => {
    const pagina = await abrir('/');
    expect(pagina.querySelector('header.site-header')).not.toBeNull();
    expect(pagina.querySelector('a.skip-link')?.getAttribute('href')).toBe('#contenido');
    expect(pagina.querySelector('main#contenido')).not.toBeNull();
  });

  it('no tiene pie de página, como el sitio React', async () => {
    const pagina = await abrir('/');
    // El panel de la canasta lleva su propio <footer> (el subtotal), como en React.
    expect(pagina.querySelector('footer:not(.canasta-pie)')).toBeNull();
  });

  it('una ruta que no existe muestra la 404 con la cabecera', async () => {
    const pagina = await abrir('/no-existe');
    expect(pagina.querySelector('h1')?.textContent).toContain('No encontramos esta página');
    expect(pagina.querySelector('header.site-header')).not.toBeNull();
  });

  it('/admin sin sesión lleva a entrar (rolGuard), con la cabecera como en React', async () => {
    const pagina = await abrir('/admin');
    expect(TestBed.inject(Router).url).toBe('/cuenta/entrar');
    expect(pagina.querySelector('header.site-header')).not.toBeNull();
  });
});
