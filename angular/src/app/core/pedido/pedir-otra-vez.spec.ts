import { Producto } from '../catalogo/producto';
import { pedirOtraVez } from './pedir-otra-vez';

const producto = (p: Partial<Producto>): Producto => ({
  nombre: '', categoria: 'panes', precio: 0, foto: '', alt: '', disponible: true, destacado: false, etiqueta: null, tamanos: [], ...p,
});
const CATALOGO = [
  producto({ nombre: 'Pan redondo', precio: 0.3 }),
  producto({ nombre: 'Torta', tamanos: [{ valor: 'Porción', precio: 1.2 }, { valor: 'Entera', precio: 9 }] }),
  producto({ nombre: 'Rosca', precio: 1, disponible: false }),
];

describe('Pedir otra vez', () => {
  it('pone lo disponible con el precio de hoy y dice lo que ya no está', () => {
    const r = pedirOtraVez({ lineas: [
      { nombre: 'Pan redondo', cantidad: 4 }, { nombre: 'Torta Entera', cantidad: 1 }, { nombre: 'Rosca', cantidad: 2 }, { nombre: 'Palanqueta', cantidad: 1 },
    ] }, CATALOGO);
    expect(r.lineas.map((l) => [l.nombre, l.precio, l.cantidad])).toEqual([['Pan redondo', 0.3, 4], ['Torta Entera', 9, 1]]);
    expect(r.aviso).toBe('Pusimos en tu canasta 4 × Pan redondo y 1 × Torta Entera, con el precio de hoy. Ya no tenemos Rosca y Palanqueta.');
    expect(r.entro).toBe(true);
  });

  it('respeta el tope de 100 con lo que ya hay en la canasta', () => {
    const r = pedirOtraVez({ lineas: [{ nombre: 'Pan redondo', cantidad: 10 }] }, CATALOGO, [['pan-redondo', { nombre: 'Pan redondo', precio: 0.3, cantidad: 100 }]]);
    expect(r.entro).toBe(false);
    expect(r.aviso).toBe('Pan redondo ya llega al máximo de 100 por producto. No pusimos nada en tu canasta.');
  });
});
