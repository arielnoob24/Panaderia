import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Cabecera } from './cabecera';

// Una página vacía para las rutas de la prueba.
@Component({ template: '' })
class Vacia {}

describe('Cabecera', () => {
  let fixture: ComponentFixture<Cabecera>;
  let cabecera: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Cabecera],
      providers: [provideRouter([{ path: '**', component: Vacia }])],
    }).compileComponents();
    fixture = TestBed.createComponent(Cabecera);
    cabecera = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  const boton = () => cabecera.querySelector<HTMLButtonElement>('.menu-toggle')!;
  const menu = () => cabecera.querySelector<HTMLElement>('#main-nav')!;

  it('tiene las cuatro opciones del sitio React, en orden', () => {
    const textos = Array.from(menu().querySelectorAll('a')).map((a) => a.textContent?.trim());
    expect(textos).toEqual(['Inicio', 'Nosotros', 'Tienda', 'Contáctanos']);
  });

  it('el botón abre y cierra el menú del teléfono', () => {
    expect(boton().getAttribute('aria-expanded')).toBe('false');

    boton().click();
    fixture.detectChanges();
    expect(boton().getAttribute('aria-expanded')).toBe('true');
    expect(boton().getAttribute('aria-label')).toBe('Cerrar menú');
    expect(menu().classList.contains('is-open')).toBe(true);

    boton().click();
    fixture.detectChanges();
    expect(menu().classList.contains('is-open')).toBe(false);
  });

  it('Escape cierra el menú abierto', () => {
    boton().click();
    fixture.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(menu().classList.contains('is-open')).toBe(false);
  });

  it('marca la página actual con aria-current="page" y la pastilla', async () => {
    await TestBed.inject(Router).navigateByUrl('/tienda/panes');
    fixture.detectChanges();
    const actual = menu().querySelector('a[aria-current="page"]');
    expect(actual?.textContent?.trim()).toBe('Tienda');
    expect(actual?.querySelector('.nav-indicador')).not.toBeNull();
  });
});
