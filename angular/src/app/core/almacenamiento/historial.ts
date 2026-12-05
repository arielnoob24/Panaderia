// ---- Los pedidos ya hechos, en este navegador (IndexedDB) ------------------------
// Como la parte de IndexedDB de frontend/src/servicios/storage.js: la misma
// base (eltradicional) y el mismo almacén (pedidos), con el número de pedido
// como clave. Cada pago aprobado deja aquí su recibo; Mis pedidos los junta
// con los de la API. Nada de esto es sensible: no lleva tarjeta ni token.
//
// Nunca lanza: si IndexedDB no se abre (ventana privada), no hay historial
// local y se sigue.

export interface PedidoGuardado {
  numero: string;
  correo?: string;
  fecha: string;
  estado?: string;
  modo: string;
  direccion?: string;
  metodo?: string;
  subtotal: number;
  envio: number;
  total: number;
  lineas: { id?: string; nombre: string; precio: number; cantidad: number }[];
}

const BASE = 'eltradicional';
const ALMACEN = 'pedidos';
const VERSION = 1;

let abriendo: Promise<IDBDatabase> | null = null;

function abrir(): Promise<IDBDatabase> {
  abriendo ??= new Promise<IDBDatabase>((listo, falla) => {
    if (!globalThis.indexedDB) { falla(new Error('este navegador no trae IndexedDB')); return; }
    const pet = indexedDB.open(BASE, VERSION);
    pet.onupgradeneeded = () => {
      const db = pet.result;
      if (!db.objectStoreNames.contains(ALMACEN)) db.createObjectStore(ALMACEN, { keyPath: 'numero' }).createIndex('fecha', 'fecha');
    };
    pet.onsuccess = () => listo(pet.result);
    pet.onerror = () => falla(pet.error);
    pet.onblocked = () => falla(new Error('la base está bloqueada'));
  }).catch((e) => { abriendo = null; throw e; });
  return abriendo;
}

export async function guardarPedido(recibo: PedidoGuardado): Promise<boolean> {
  try {
    const db = await abrir();
    await new Promise<void>((listo, falla) => {
      const t = db.transaction(ALMACEN, 'readwrite');
      t.objectStore(ALMACEN).put(recibo);
      t.oncomplete = () => listo();
      t.onerror = () => falla(t.error);
      t.onabort = () => falla(t.error);
    });
    return true;
  } catch (e) {
    console.warn('No se pudo guardar el pedido en el historial:', e);
    return false;
  }
}

/** Todos los guardados, el más nuevo primero; [] si la base no se abre. */
export async function pedidosGuardados(): Promise<PedidoGuardado[]> {
  try {
    const db = await abrir();
    const todos = await new Promise<PedidoGuardado[]>((listo, falla) => {
      const pet = db.transaction(ALMACEN, 'readonly').objectStore(ALMACEN).getAll();
      pet.onsuccess = () => listo(pet.result || []);
      pet.onerror = () => falla(pet.error);
    });
    return todos.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  } catch {
    return [];
  }
}
