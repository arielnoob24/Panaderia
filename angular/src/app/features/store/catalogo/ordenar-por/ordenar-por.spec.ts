import { ComponentFixture, TestBed } from '@angular/core/testing';
import { OpcionOrden, OrdenarPor } from './ordenar-por';

const OPCIONES: OpcionOrden[] = [
  ['recomendados', 'Recomendados'],
  ['precio-asc', 'Precio: de menor a mayor', 'asc'],
  ['precio-desc', 'Precio: de mayor a menor', 'desc'],
  ['nombre', 'Nombre: de la A a la Z', 'asc'],
];

describe('OrdenarPor', () => {
  let fixture: ComponentFixture<OrdenarPor>;
  let boton: HTMLElement;
  let elegido: string | undefined;

  beforeEach(() => {
    fixture = TestBed.createComponent(OrdenarPor);
    fixture.componentRef.setInput('opciones', OPCIONES);
    fixture.componentRef.setInput('valor', 'recomendados');
    fixture.componentRef.setInput('rotuloId', 'rotulo');
    elegido = undefined;
    fixture.componentInstance.cambio.subscribe((v) => (elegido = v));
    fixture.detectChanges();
    boton = (fixture.nativeElement as HTMLElement).querySelector('[role="combobox"]')!;
  });

  const tecla = (key: string) => {
    boton.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    fixture.detectChanges();
  };

  it('Abajo abre la lista en la elegida; Abajo y Enter eligen la siguiente', () => {
    tecla('ArrowDown');
    expect(boton.getAttribute('aria-expanded')).toBe('true');
    expect(boton.getAttribute('aria-activedescendant')).toMatch(/-op-0$/);
    tecla('ArrowDown');
    tecla('Enter');
    expect(elegido).toBe('precio-asc');
    expect(boton.getAttribute('aria-expanded')).toBe('false');
  });

  it('Escape cierra sin cambiar', () => {
    tecla('End');
    tecla('Escape');
    expect(boton.getAttribute('aria-expanded')).toBe('false');
    expect(elegido).toBeUndefined();
  });

  it('una letra salta a la opción que empieza por ella', () => {
    tecla('n');
    expect(boton.getAttribute('aria-activedescendant')).toMatch(/-op-3$/);
  });
});
