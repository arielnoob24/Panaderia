import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { Horario } from '../../core/horario';
import { HorarioService } from '../../core/horario.service';
import { Globo } from '../../shared/globo/globo';
import { Contacto } from './contacto/contacto';
import { Nosotros } from './nosotros/nosotros';

// Un horario fijo: un sábado a mediodía, abierto.
const SABADO: Horario = { dia: 6, festivo: false, abre: '09:00', cierra: '21:00', abierto: true, antesDeAbrir: false };

describe('Las páginas de nosotros y contacto (paso 8)', () => {
  beforeEach(() => {
    // Firestore no contesta en las pruebas: no hay avisos.
    vi.stubGlobal('fetch', vi.fn(async () => new Response('[]')));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: HorarioService, useValue: { hoy: signal(SABADO) } }],
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('/nosotros: título de la pestaña, la historia y los tres principios', async () => {
    const f = TestBed.createComponent(Nosotros);
    await f.whenStable();
    const el = f.nativeElement as HTMLElement;
    expect(TestBed.inject(Title).getTitle()).toBe('Nosotros | El Tradicional');
    expect(el.querySelector('h1')?.textContent).toContain('nuestro ingrediente');
    expect([...el.querySelectorAll('.principio h3')].map((h) => h.textContent)).toEqual(['Masa madre viva', 'Fermentación natural', 'Origen cercano']);
    expect(el.querySelector<HTMLAnchorElement>('.nosotros-llegar')?.getAttribute('href')).toBe('/contacto');
  });

  it('/contacto: el día de hoy en el horario y el estado de la insignia', async () => {
    const f = TestBed.createComponent(Contacto);
    await f.whenStable();
    const el = f.nativeElement as HTMLElement;
    const hoy = el.querySelectorAll('.carta-horario .is-today');
    expect(hoy.length).toBe(1);
    expect(hoy[0].querySelector('dt')?.textContent).toContain('Sáb — Dom');
    expect(el.querySelector('.contacto-horario > .open-label')?.textContent?.trim()).toBe('Abierto · cierra 21:00');
    // El mapa sale del sitio: otra pestaña, y el lector lo oye.
    const mapa = el.querySelector<HTMLAnchorElement>('.contacto-mapa-enlace')!;
    expect(mapa.target).toBe('_blank');
    expect(mapa.textContent).toContain('(abre en una pestaña nueva)');
    // Sin avisos de Firestore no se pinta la nota.
    expect(el.querySelector('.avisos-local')).toBeNull();
  });

  it('/contacto: el mapa solo toma el puntero tras un clic', async () => {
    const f = TestBed.createComponent(Contacto);
    await f.whenStable();
    const marco = (f.nativeElement as HTMLElement).querySelector<HTMLElement>('.contacto-mapa-marco')!;
    expect(marco.classList.contains('is-activo')).toBe(false);
    marco.click();
    await f.whenStable();
    expect(marco.classList.contains('is-activo')).toBe(true);
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await f.whenStable();
    expect(marco.classList.contains('is-activo')).toBe(false);
  });
});

describe('El globo de ayuda (paso 9)', () => {
  it('con el teclado sale al momento y Escape lo esconde', async () => {
    const f = TestBed.createComponent(Globo);
    document.body.appendChild(f.nativeElement);
    await f.whenStable();
    const boton = document.createElement('button');
    boton.dataset['tip'] = 'Tu canasta';
    document.body.appendChild(boton);
    const globo = f.nativeElement as HTMLElement;

    boton.focus();
    expect(globo.hidden).toBe(false);
    expect(globo.textContent).toBe('Tu canasta');
    expect(boton.getAttribute('aria-describedby')).toBe('globo-ayuda');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(globo.classList.contains('is-open')).toBe(false);
    expect(boton.hasAttribute('aria-describedby')).toBe(false);
    boton.remove();
    globo.remove();
  });
});
