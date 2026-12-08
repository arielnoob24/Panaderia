import { dinero } from '../../../core/catalogo/producto';
import {
  cant, cantidadBuena, costoClaro, documentoClaro, numeroDe, cantidadRecetaBuena, claseEstado, metodoTexto, condiciones, consultaKardex, consumoDeTanda, conSigno, costo, diasCreditoBuenos, factorSolo, precioBueno,
} from './inventario';

// Las cuentas del inventario que el panel hace antes de ir a la API.
describe('validaciones del inventario', () => {
  it('un precio es mayor que 0, menor que 10000 y con hasta 4 decimales (coma o punto)', () => {
    expect(precioBueno('45')).toBe(true);
    expect(precioBueno('2,50')).toBe(true);
    expect(precioBueno('0.0009')).toBe(true);
    expect(precioBueno('0')).toBe(false);
    expect(precioBueno('-5')).toBe(false);
    expect(precioBueno('10000')).toBe(false);
    expect(precioBueno('1.23456')).toBe(false);
    expect(precioBueno('')).toBe(false);
  });

  it('una cantidad de compra es mayor que 0 con hasta 2 decimales; la de receta, hasta 3', () => {
    expect(cantidadBuena('2')).toBe(true);
    expect(cantidadBuena('0')).toBe(false);
    expect(cantidadBuena('1,255')).toBe(false);
    expect(cantidadRecetaBuena('4000')).toBe(true);
    expect(cantidadRecetaBuena('0,125')).toBe(true);
    expect(cantidadRecetaBuena('0')).toBe(false);
  });

  it('los días de crédito van de 0 a 365 y se dicen como condiciones', () => {
    expect(diasCreditoBuenos('0')).toBe(true);
    expect(diasCreditoBuenos('30')).toBe(true);
    expect(diasCreditoBuenos('366')).toBe(false);
    expect(diasCreditoBuenos('-1')).toBe(false);
    expect(condiciones(0)).toBe('Contado');
    expect(condiciones(30)).toBe('Crédito a 30 días');
    expect(condiciones(1)).toBe('Crédito a 1 día');
  });

  it('cada estado tiene su distintivo', () => {
    expect(claseEstado('Borrador')).toBe('is-abierto');
    expect(claseEstado('Emitida')).toBe('is-espera');
    expect(claseEstado('Recibida parcialmente')).toBe('is-espera');
    expect(claseEstado('Recibida totalmente')).toBe('is-entregado');
    expect(claseEstado('Cancelada')).toBe('is-cancelado');
    expect(claseEstado('Pendiente')).toBe('is-abierto');
    expect(claseEstado('Parcial')).toBe('is-espera');
    expect(claseEstado('Pagado')).toBe('is-entregado');
  });
});

describe('consumoDeTanda', () => {
  // El lote "Pan Base" del SRS, con lo que deja la OC-001.
  const receta = [
    { material: 'MAT1', nombre: 'Harina', cantidad: 4000, unidad: 'g', hay: 100000, minimo: 97000 },
    { material: 'MAT2', nombre: 'Levadura', cantidad: 500, unidad: 'g', hay: 5000, minimo: 0 },
    { material: 'MAT3', nombre: 'Agua', cantidad: 500, unidad: 'ml', hay: 100000, minimo: 0 },
  ];

  it('un lote saca lo de la receta y avisa si algo queda bajo el mínimo', () => {
    const c = consumoDeTanda(receta, 1);
    expect(c.map((x) => x.necesita)).toEqual([4000, 500, 500]);
    expect(c[0].queda).toBe(96000);
    expect(c[0].bajoMinimo).toBe(true);
    expect(c.some((x) => x.falta > 0)).toBe(false);
  });

  it('si no alcanza, dice cuánto falta (y eso no cuenta como bajo el mínimo)', () => {
    const c = consumoDeTanda(receta, 11);
    expect(c[1].necesita).toBe(5500);
    expect(c[1].falta).toBe(500);
    expect(c[1].bajoMinimo).toBe(false);
  });

  it('sin unidades válidas no saca nada', () => {
    expect(consumoDeTanda(receta, Number.NaN).every((x) => x.necesita === 0)).toBe(true);
  });
});

describe('factorSolo y consultaKardex', () => {
  const unidades = [
    { codigo: 'G', abreviatura: 'g', nombre: 'Gramo', base: null, baseCodigo: null, contenido: 1 },
    { codigo: 'SACO', abreviatura: 'saco', nombre: 'Saco de 50 kg', base: 'g', baseCodigo: 'G', contenido: 50000 },
    { codigo: 'U', abreviatura: 'u', nombre: 'Unidad', base: null, baseCodigo: null, contenido: 1 },
  ];

  it('el factor sale solo si las unidades son de la misma base', () => {
    expect(factorSolo(unidades, 'SACO', 'G')).toBe(50000);
    expect(factorSolo(unidades, 'G', 'G')).toBe(1);
    expect(factorSolo(unidades, 'U', 'G')).toBeNull();
  });

  it('el kárdex lleva en la URL solo los filtros con algo', () => {
    expect(consultaKardex({ desde: '', material: 'MAT001', tipo: 'Producción' })).toBe('?material=MAT001&tipo=Producci%C3%B3n');
    expect(consultaKardex({ desde: ' ', hasta: '' })).toBe('');
  });
});

describe('costo', () => {
  it('escribe un costo unitario con los decimales que tiene', () => {
    expect(costo(0.0009)).toBe('$0.0009');
    expect(costo(45)).toBe('$45.00');
    expect(costo(2.5)).toBe('$2.50');
    expect(costo(0.0001)).toBe('$0.0001');
    // Un precio de compra por quintal ($0,90/kg × 45,3592 kg) no se redondea a centavos.
    expect(costo(40.8233)).toBe('$40.8233');
    expect(costo('43.0912')).toBe('$43.0912');
  });
});

describe('conSigno', () => {
  it('pone el signo antes del dólar', () => {
    expect(conSigno(-3.6)).toBe('-$3.60');
    expect(conSigno(86.4)).toBe('$86.40');
    // Las filas de una tanda: con sus 4 decimales suman lo que costó.
    expect(conSigno(-0.3045)).toBe('-$0.3045');
    expect(conSigno(1.25)).toBe('$1.25');
  });
});

describe('palabras del inventario', () => {
  it('dice la unidad entera y en plural', () => {
    expect(cant(4, 'saco')).toBe('4 sacos');
    expect(cant(1, 'saco')).toBe('1 saco');
    expect(cant(2, 'paca12')).toBe('2 pacas de 12');
    expect(cant(250, 'g')).toBe('250 g');
  });

  it('dice el método en palabras', () => {
    expect(metodoTexto('FEFO')).toBe('Sale primero lo que caduca antes');
    expect(metodoTexto('XYZ')).toBe('XYZ');
  });

  it('un negativo lleva el signo antes del dólar', () => {
    expect(dinero(-0.5)).toBe('-$0.50');
    expect(dinero(-0.001)).toBe('$0.00');
    expect(dinero(3)).toBe('$3.00');
  });
});

describe('Los códigos y los costos en palabras', () => {
  it('dice el documento sin el prefijo de la base', () => {
    expect(documentoClaro('OCO0000012')).toBe('Orden de compra n.º 12');
    expect(numeroDe('OPA0000007')).toBe('n.º 7');
    expect(numeroDe('raro')).toBe('raro');
    expect(documentoClaro('ORP0000003')).toBe('Tanda n.º 3');
    expect(documentoClaro('LMA0000040')).toBe('Lote n.º 40');
    expect(documentoClaro('XYZ0000001')).toBe('XYZ0000001');
    expect(documentoClaro(null)).toBe('');
  });
  it('el costo por gramo se dice por kilo, el de ml por litro', () => {
    expect(costoClaro(0.0009, 'g')).toBe('$0.90 el kg');
    expect(costoClaro(0.0015, 'ml')).toBe('$1.50 el litro');
    expect(costoClaro(0.25, 'u')).toBe('$0.25 c/u');
    expect(costoClaro(null, 'g')).toBe('—');
  });
});
