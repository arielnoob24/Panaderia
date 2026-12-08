import { estadoDelPie, horarioDeHoy, proximosFeriados } from './horario';
import { leerAvisos } from './avisos-local';
import { limpiarLinea, limpiarTexto } from '../shared/formularios/validadores';

describe('El horario de /contacto (copia de horario.js)', () => {
  it('dice si está abierto y a qué hora cierra o abre', () => {
    // Un martes cualquiera (no feriado), y un sábado.
    const martes = (h: number) => horarioDeHoy(new Date(2026, 11, 8, h, 0));
    expect(estadoDelPie(martes(7))).toBe('Cerrado · abre 08:00');
    expect(estadoDelPie(martes(10))).toBe('Abierto · cierra 20:00');
    expect(estadoDelPie(martes(21))).toBe('Cerrado · abre mañana');
    expect(martes(10).dia).toBe(2);
    expect(estadoDelPie(horarioDeHoy(new Date(2026, 11, 12, 20, 30)))).toBe('Abierto · cierra 21:00');
  });

  it('en feriado está cerrado todo el día', () => {
    expect(estadoDelPie(horarioDeHoy(new Date(2026, 11, 25, 12, 0)))).toBe('Cerrado · día festivo');
  });
});

describe('Los avisos del local (Firestore, solo lectura)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('devuelve los activos con texto, por su orden', async () => {
    const fila = (id: string, texto: string, orden: string) =>
      ({ document: { name: `p/avisos/${id}`, fields: { texto: { stringValue: texto }, orden: { integerValue: orden } } } });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify([fila('b', 'Segundo', '2'), fila('a', ' Primero ', '1'), fila('c', '  ', '0'), {}]))));
    expect(await leerAvisos()).toEqual([{ id: 'a', texto: 'Primero', orden: 1 }, { id: 'b', texto: 'Segundo', orden: 2 }]);
  });

  it('si Firestore no contesta, no hay avisos (y no lanza)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('sin red'); }));
    expect(await leerAvisos()).toEqual([]);
    vi.stubGlobal('fetch', vi.fn(async () => new Response('no', { status: 403 })));
    expect(await leerAvisos()).toEqual([]);
  });
});

describe('La limpieza de lo escrito en los formularios', () => {
  it('quita espacios de más y caracteres de control, y respeta el tope', () => {
    expect(limpiarLinea('  Av. 15   de\tNoviembre \u0000 ')).toBe('Av. 15 de Noviembre');
    expect(limpiarLinea('abcdef', 3)).toBe('abc');
    expect(limpiarTexto(' Timbre  dañado.\nHay perro. ')).toBe('Timbre dañado.\nHay perro.');
  });
});

describe('proximosFeriados', () => {
  it('da los siguientes, con nombre, y pasa al año que viene', () => {
    const f = proximosFeriados(3, new Date(2026, 11, 7));
    expect(f.map((x) => x.nombre)).toEqual(['Navidad', 'Año Nuevo', 'Carnaval']);
    expect(f[1].fecha.getFullYear()).toBe(2027);
    // Carnaval 2027: Pascua es el 28 de marzo, Carnaval el 8 de febrero.
    expect([f[2].fecha.getMonth(), f[2].fecha.getDate()]).toEqual([1, 8]);
  });
  it('el día del feriado cuenta', () => {
    expect(proximosFeriados(1, new Date(2026, 11, 25, 15))[0].nombre).toBe('Navidad');
  });
});
