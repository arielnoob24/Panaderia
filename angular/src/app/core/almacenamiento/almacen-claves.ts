import { InjectionToken } from '@angular/core';

// ---- Dónde vive la clave AES de la sesión --------------------------------
// La clave es una CryptoKey NO extraíble: se puede usar para cifrar y
// descifrar, pero nadie puede leer sus bytes (ni este código). IndexedDB la
// guarda tal cual (clon estructurado), así la sesión sobrevive a recargar la
// página. sessionStorage no sirve para esto: solo guarda texto.
//
// Detrás de una interfaz para poder probar el StorageService sin IndexedDB.

export interface AlmacenClaves {
  /** La clave guardada, o null si no hay. Rechaza si IndexedDB no funciona. */
  leer(): Promise<CryptoKey | null>;
  guardar(clave: CryptoKey): Promise<void>;
  borrar(): Promise<void>;
}

// Nombre propio: en GitHub Pages el origen (arielnoob24.github.io) lo
// comparten todos los repositorios del usuario.
const BASE = 'el-tradicional-angular';
const ALMACEN = 'claves';
const ID = 'sesion';

const esCryptoKey = (v: unknown): v is CryptoKey =>
  typeof v === 'object' && v !== null && 'algorithm' in v && 'usages' in v && 'extractable' in v;

export class ClavesIndexedDb implements AlmacenClaves {
  constructor(private readonly base: string = BASE) {}

  async leer(): Promise<CryptoKey | null> {
    const valor = await this.operar<unknown>('readonly', (s) => s.get(ID));
    return esCryptoKey(valor) ? valor : null;
  }

  async guardar(clave: CryptoKey): Promise<void> {
    await this.operar('readwrite', (s) => s.put(clave, ID));
  }

  async borrar(): Promise<void> {
    await this.operar('readwrite', (s) => s.delete(ID));
  }

  private abrir(): Promise<IDBDatabase> {
    return new Promise((resolver, rechazar) => {
      const pedido = indexedDB.open(this.base, 1);
      pedido.onupgradeneeded = () => pedido.result.createObjectStore(ALMACEN);
      pedido.onsuccess = () => resolver(pedido.result);
      pedido.onerror = () => rechazar(pedido.error);
      pedido.onblocked = () => rechazar(new Error('IndexedDB bloqueada'));
    });
  }

  private async operar<T>(modo: IDBTransactionMode, hacer: (s: IDBObjectStore) => IDBRequest): Promise<T> {
    const db = await this.abrir();
    try {
      return await new Promise<T>((resolver, rechazar) => {
        const tx = db.transaction(ALMACEN, modo);
        const pedido = hacer(tx.objectStore(ALMACEN));
        tx.oncomplete = () => resolver(pedido.result as T);
        tx.onerror = () => rechazar(tx.error);
        tx.onabort = () => rechazar(tx.error);
      });
    } finally {
      db.close();
    }
  }
}

export const ALMACEN_CLAVES = new InjectionToken<AlmacenClaves>('ALMACEN_CLAVES', {
  providedIn: 'root',
  factory: () => new ClavesIndexedDb(),
});
