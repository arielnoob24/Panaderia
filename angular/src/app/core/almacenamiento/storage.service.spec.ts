import { TestBed } from '@angular/core/testing';
import { ALMACEN_CLAVES, AlmacenClaves, ClavesIndexedDb } from './almacen-claves';
import { StorageService } from './storage.service';

// Un JWT de ejemplo (sin firma real): lo que se guardará de verdad.
const JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMiLCJyb2xlcyI6WyJDbGllbnRlIl0sImV4cCI6OTk5OTk5OTk5OX0.firma';
const ENTRADA = 'et.seguro.token';

let n = 0;
function servicio(almacen: AlmacenClaves = new ClavesIndexedDb(`prueba-${++n}`)): { s: StorageService; almacen: AlmacenClaves } {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [{ provide: ALMACEN_CLAVES, useValue: almacen }] });
  return { s: TestBed.inject(StorageService), almacen };
}

// Lo que sería recargar la página: otra instancia del servicio, mismo
// sessionStorage y misma IndexedDB.
function recargar(almacen: AlmacenClaves): StorageService {
  return servicio(almacen).s;
}

const sinIndexedDb: AlmacenClaves = {
  leer: () => Promise.reject(new Error('sin IndexedDB')),
  guardar: () => Promise.reject(new Error('sin IndexedDB')),
  borrar: () => Promise.reject(new Error('sin IndexedDB')),
};

describe('StorageService (sessionStorage cifrado)', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  it('guarda y lee el mismo texto', async () => {
    const { s } = servicio();
    expect(await s.guardarSeguro('token', JWT)).toBe(true);
    expect(await s.leerSeguro('token')).toBe(JWT);
  });

  it('en sessionStorage solo queda texto cifrado: ni el JWT ni nada que empiece por eyJ', async () => {
    const { s } = servicio();
    await s.guardarSeguro('token', JWT);
    const guardado = sessionStorage.getItem(ENTRADA)!;
    expect(guardado).toMatch(/^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+$/);
    expect(guardado).not.toContain('eyJ');
    expect(guardado).not.toContain(JWT);
  });

  it('dos escrituras del mismo valor dan textos distintos (IV aleatorio)', async () => {
    const { s } = servicio();
    await s.guardarSeguro('token', JWT);
    const primero = sessionStorage.getItem(ENTRADA);
    await s.guardarSeguro('token', JWT);
    const segundo = sessionStorage.getItem(ENTRADA);
    expect(primero).not.toBe(segundo);
    expect(primero!.split('.')[1]).not.toBe(segundo!.split('.')[1]);
  });

  it('sobrevive a una recarga: la clave sigue en IndexedDB', async () => {
    const { s, almacen } = servicio();
    await s.guardarSeguro('token', JWT);
    expect(await recargar(almacen).leerSeguro('token')).toBe(JWT);
  });

  it('un byte alterado da null y borra el valor', async () => {
    const { s } = servicio();
    await s.guardarSeguro('token', JWT);
    const [v, iv, datos] = sessionStorage.getItem(ENTRADA)!.split('.');
    const otro = (datos[5] === 'A' ? 'B' : 'A');
    sessionStorage.setItem(ENTRADA, `${v}.${iv}.${datos.slice(0, 5)}${otro}${datos.slice(6)}`);
    expect(await s.leerSeguro('token')).toBeNull();
    expect(sessionStorage.getItem(ENTRADA)).toBeNull();
  });

  it('basura o formato desconocido da null y se borra', async () => {
    const { s } = servicio();
    for (const basura of ['texto-plano', JWT, 'v2.AAAA.BBBB', 'v1.%%%.###', 'v1.AAAA.BBBB']) {
      sessionStorage.setItem(ENTRADA, basura);
      expect(await s.leerSeguro('token')).toBeNull();
      expect(sessionStorage.getItem(ENTRADA)).toBeNull();
    }
  });

  it('sin la clave (se borró de IndexedDB) da null al recargar', async () => {
    const { s, almacen } = servicio();
    await s.guardarSeguro('token', JWT);
    await almacen.borrar();
    expect(await recargar(almacen).leerSeguro('token')).toBeNull();
    expect(sessionStorage.getItem(ENTRADA)).toBeNull();
  });

  it('con otra clave (otra base de IndexedDB) no se descifra', async () => {
    const { s } = servicio();
    await s.guardarSeguro('token', JWT);
    const otra = servicio().s;
    await otra.guardarSeguro('otro', 'x'); // crea su propia clave
    expect(await otra.leerSeguro('token')).toBeNull();
  });

  it('un valor copiado a otra entrada no se descifra (el nombre va como AAD)', async () => {
    const { s } = servicio();
    await s.guardarSeguro('token', JWT);
    sessionStorage.setItem('et.seguro.otro', sessionStorage.getItem(ENTRADA)!);
    expect(await s.leerSeguro('otro')).toBeNull();
    expect(await s.leerSeguro('token')).toBe(JWT);
  });

  it('la clave no es extraíble: no se pueden exportar sus bytes', async () => {
    const { s, almacen } = servicio();
    await s.guardarSeguro('token', JWT);
    const clave = await almacen.leer();
    expect(clave).not.toBeNull();
    expect(clave!.extractable).toBe(false);
    expect(clave!.algorithm.name).toBe('AES-GCM');
    expect((clave!.algorithm as AesKeyAlgorithm).length).toBe(256);
    await expect(crypto.subtle.exportKey('raw', clave!)).rejects.toBeTruthy();
  });

  it('vaciarSeguro borra los valores cifrados y la clave; lo de localStorage se queda', async () => {
    const { s, almacen } = servicio();
    await s.guardarSeguro('token', JWT);
    await s.guardarSeguro('otro', 'abc');
    sessionStorage.setItem('ajeno', 'se queda');
    s.guardar('canasta', [{ id: 1 }]);
    await s.vaciarSeguro();
    expect(sessionStorage.getItem(ENTRADA)).toBeNull();
    expect(sessionStorage.getItem('et.seguro.otro')).toBeNull();
    expect(sessionStorage.getItem('ajeno')).toBe('se queda');
    expect(await almacen.leer()).toBeNull();
    expect(await s.leerSeguro('token')).toBeNull();
    expect(s.leer('canasta')).toEqual([{ id: 1 }]);
  });

  it('después de vaciar se puede volver a entrar con una clave nueva', async () => {
    const { s, almacen } = servicio();
    await s.guardarSeguro('token', JWT);
    const vieja = await almacen.leer();
    await s.vaciarSeguro();
    await s.guardarSeguro('token', 'nuevo');
    expect(await s.leerSeguro('token')).toBe('nuevo');
    expect(await almacen.leer()).not.toBe(vieja);
  });

  it('dos escrituras a la vez con la base vacía usan una sola clave', async () => {
    const { s, almacen } = servicio();
    await Promise.all([s.guardarSeguro('a', '1'), s.guardarSeguro('b', '2')]);
    const tras = recargar(almacen);
    expect(await tras.leerSeguro('a')).toBe('1');
    expect(await tras.leerSeguro('b')).toBe('2');
  });

  it('sin IndexedDB funciona en memoria, y al recargar no hay sesión', async () => {
    const { s } = servicio(sinIndexedDb);
    expect(await s.guardarSeguro('token', JWT)).toBe(true);
    expect(await s.leerSeguro('token')).toBe(JWT);
    expect(await recargar(sinIndexedDb).leerSeguro('token')).toBeNull();
    await expect(s.vaciarSeguro()).resolves.toBeUndefined();
  });
});

describe('StorageService (localStorage, sin cifrar)', () => {
  beforeEach(() => localStorage.clear());

  it('guarda y lee JSON', () => {
    const { s } = servicio();
    expect(s.guardar('preferencias', { orden: 'precio' })).toBe(true);
    expect(s.leer<{ orden: string }>('preferencias')).toEqual({ orden: 'precio' });
  });

  it('lo que no existe o no es JSON da null', () => {
    const { s } = servicio();
    expect(s.leer('nada')).toBeNull();
    localStorage.setItem('roto', '{no es json');
    expect(s.leer('roto')).toBeNull();
  });

  it('borrar quita la entrada', () => {
    const { s } = servicio();
    s.guardar('filtro', 'panes');
    s.borrar('filtro');
    expect(s.leer('filtro')).toBeNull();
  });
});
