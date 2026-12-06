import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, input } from '@angular/core';
import { Trazo, barra, enrollado, espiga, gavilla, grano, hogaza, mazorca } from './trazos';

// ---- El fondo dibujado de cada vista --------------------------------------
// Como frontend/src/comun/FondoDibujo.jsx: trigo y pan en línea fina, detrás
// del contenido, para que la masa no se vea vacía. Es papel pintado: va con
// aria-hidden y sin eventos de puntero. Cada pieza es un <svg> anclado a una
// esquina con un ancho fijo (fondo-dibujo.css).

interface Pieza {
  donde: string; // la esquina: 'arriba-derecha', ... o 'patron' (el inicio)
  caja: string; // el viewBox
  trazos: Trazo[];
  nombre?: string;
  estilo?: string; // dónde va cada espiga del inicio (variables CSS)
}

// Las 18 espigas del inicio, repartidas y giradas para que no parezca una
// cuadrícula: [giro, escala, x, y, ancho] en escritorio y [x, y, ancho] en
// el teléfono. Los números son los del sitio React.
const ESPIGAS: [number, number, string, string, string, string, string, string][] = [
  [24, 0.7, '3%', '4%', '148px', '-8%', '2%', '108px'],
  [-28, 0.64, '25%', '2%', '136px', '19%', '1%', '96px'],
  [18, 0.68, '51%', '5%', '142px', '48%', '5%', '102px'],
  [-22, 0.7, '78%', '1%', '146px', '77%', '3%', '100px'],
  [-16, 0.62, '8%', '28%', '128px', '-5%', '25%', '100px'],
  [22, 0.66, '34%', '25%', '138px', '24%', '28%', '92px'],
  [-26, 0.64, '61%', '30%', '134px', '53%', '27%', '104px'],
  [30, 0.62, '86%', '25%', '132px', '82%', '29%', '102px'],
  [26, 0.65, '1%', '52%', '134px', '-8%', '51%', '102px'],
  [-18, 0.68, '27%', '49%', '142px', '19%', '50%', '96px'],
  [24, 0.6, '54%', '53%', '126px', '48%', '49%', '100px'],
  [-30, 0.68, '81%', '50%', '140px', '78%', '52%', '104px'],
  [-24, 0.64, '7%', '76%', '132px', '-4%', '75%', '96px'],
  [30, 0.68, '33%', '74%', '140px', '23%', '76%', '102px'],
  [-20, 0.62, '60%', '78%', '130px', '51%', '74%', '96px'],
  [26, 0.66, '86%', '75%', '136px', '82%', '77%', '104px'],
  [-18, 0.58, '46%', '16%', '124px', '43%', '16%', '88px'],
  [24, 0.6, '67%', '64%', '128px', '67%', '63%', '94px'],
];

const PIEZAS: Record<string, Pieza[]> = {
  inicio: ESPIGAS.map(([giro, escala, x, y, ancho, mx, my, mancho], i) => ({
    nombre: `espiga-${String(i + 1).padStart(2, '0')}`,
    donde: 'patron',
    caja: '-80 -150 160 300',
    trazos: [espiga({ giro, escala })],
    estilo: `--pieza-x: ${x}; --pieza-y: ${y}; --pieza-ancho: ${ancho}; --pieza-movil-x: ${mx}; --pieza-movil-y: ${my}; --pieza-movil-ancho: ${mancho}`,
  })),
  // /nosotros, sobre la masa: la gavilla grande junto al texto y unas
  // espigas sueltas arriba a la derecha, lejos del rótulo.
  nosotros: [
    { donde: 'abajo-derecha', caja: '-150 -190 300 290', trazos: gavilla({ giro: -10, escala: 1.2 }) },
    { donde: 'arriba-izquierda', caja: '-140 -60 280 120', trazos: [espiga({ x: -40, y: 20, giro: 70, escala: 0.6 }), espiga({ x: 40, y: 10, giro: 100, escala: 0.55 }), grano({ x: 110, y: -30, giro: 40 }), grano({ x: -120, y: -36, giro: -20 })] },
  ],
  // /contacto: maíz cruzado abajo a la izquierda y una hogaza a la derecha.
  contacto: [
    { donde: 'abajo-izquierda', caja: '-110 -120 220 240', trazos: [mazorca({ x: -20, giro: -20 }), mazorca({ x: 30, y: 10, giro: 22, escala: 0.9 })] },
    { donde: 'arriba-derecha', caja: '-80 -60 160 110', trazos: [hogaza({ escala: 1 })] },
  ],
  // La tienda: panes a los lados del título.
  tienda: [
    { donde: 'arriba-izquierda', caja: '-110 -70 220 140', trazos: [barra({ giro: -14, escala: 1 }), grano({ x: 80, y: 46, giro: 20 }), grano({ x: -86, y: -46, giro: -40 })] },
    { donde: 'arriba-derecha', caja: '-120 -80 240 160', trazos: [hogaza({ x: -30, y: 10, escala: 1.1 }), enrollado({ x: 70, y: -30, giro: 18, escala: 0.62 })] },
  ],
};

@Component({
  selector: 'app-fondo-dibujo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Sin encapsulación: fondo-dibujo.css es copia del sitio React, tal cual.
  encapsulation: ViewEncapsulation.None,
  styleUrl: './fondo-dibujo.css',
  styles: `app-fondo-dibujo { display: contents; }`,
  template: `
    <div [class]="'fondo-dibujo fondo-' + vista()" aria-hidden="true">
      @for (p of piezas(); track $index) {
        <svg [attr.class]="'fondo-pieza is-' + p.donde + (p.nombre ? ' fondo-pieza-' + p.nombre : '')"
             [attr.style]="p.estilo" [attr.viewBox]="p.caja" focusable="false">
          @for (t of p.trazos; track $index) {
            <g><path [attr.d]="t.d" [attr.transform]="t.transform" /></g>
          }
        </svg>
      }
    </div>
  `,
})
export class FondoDibujo {
  readonly vista = input.required<string>();
  protected readonly piezas = computed(() => PIEZAS[this.vista()] ?? []);
}
