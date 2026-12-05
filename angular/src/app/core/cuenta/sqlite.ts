// ---- Mis pedidos en SQLite (sql.js) ----------------------------------------------
// Copia de frontend/src/servicios/sqlite.js. SQLite compilado a WebAssembly,
// dentro del navegador: con los pedidos de la cuenta se arma una base en
// memoria de dos tablas (PEDIDOS 1:N LINEAS) y con SQL sale el resumen de
// Mis pedidos. La misma base se puede descargar como archivo .sqlite.
//
// sql.js pesa (el .wasm, unos 670 kB): se carga solo cuando se pide, con
// import(). El .wasm lo copia el build a /sqljs (angular.json, "assets").
import { PedidoGuardado } from '../almacenamiento/historial';

// Lo poco de sql.js que se usa, escrito a mano (no trae tipos).
interface Sentencia { run(valores: unknown[]): void; free(): void; }
interface Base {
  run(sql: string): void;
  prepare(sql: string): Sentencia;
  exec(sql: string): { columns: string[]; values: unknown[][] }[];
  export(): Uint8Array;
  close(): void;
}
interface Motor { Database: new () => Base; }

let motor: Promise<Motor> | null = null;

// El motor, una sola vez por página.
const cargarMotor = (): Promise<Motor> => {
  motor ??= import('sql.js')
    .then((m) => {
      const iniciar = ((m as { default?: unknown }).default ?? m) as (o: object) => Promise<Motor>;
      return iniciar({ locateFile: () => new URL('sqljs/sql-wasm-browser.wasm', document.baseURI).href });
    })
    .catch((e) => { motor = null; throw e; });
  return motor;
};

const ESQUEMA = `
  CREATE TABLE pedidos (
    numero   TEXT PRIMARY KEY,
    fecha    TEXT NOT NULL,
    estado   TEXT,
    modo     TEXT NOT NULL CHECK (modo IN ('domicilio', 'retiro')),
    total    REAL NOT NULL CHECK (total >= 0)
  );
  CREATE TABLE lineas (
    numero   TEXT NOT NULL REFERENCES pedidos (numero),
    nombre   TEXT NOT NULL,
    cantidad INTEGER NOT NULL CHECK (cantidad > 0),
    precio   REAL NOT NULL CHECK (precio >= 0)
  );
`;

// Llena una base nueva con los pedidos, en una transacción y con sentencias
// preparadas (los ? los rellena sql.js): un nombre con comillas no rompe el SQL.
function armarBase(SQL: Motor, pedidos: PedidoGuardado[]): Base {
  const db = new SQL.Database();
  db.run('PRAGMA foreign_keys = ON;');
  db.run(ESQUEMA);
  const pedido = db.prepare('INSERT INTO pedidos (numero, fecha, estado, modo, total) VALUES (?, ?, ?, ?, ?)');
  const linea = db.prepare('INSERT INTO lineas (numero, nombre, cantidad, precio) VALUES (?, ?, ?, ?)');
  db.run('BEGIN');
  try {
    for (const p of pedidos) {
      pedido.run([p.numero, String(p.fecha || ''), p.estado || null, p.modo === 'domicilio' ? 'domicilio' : 'retiro', Number(p.total) || 0]);
      for (const l of Array.isArray(p.lineas) ? p.lineas : []) {
        if ((Number(l.cantidad) || 0) > 0) linea.run([p.numero, String(l.nombre), Number(l.cantidad), Number(l.precio) || 0]);
      }
    }
    db.run('COMMIT');
  } catch (e) {
    db.run('ROLLBACK');
    db.close();
    throw e;
  } finally {
    pedido.free();
    linea.free();
  }
  return db;
}

// Las filas de una consulta como objetos { columna: valor }.
function filas<T>(db: Base, sql: string): T[] {
  const [r] = db.exec(sql);
  return r ? r.values.map((v) => Object.fromEntries(r.columns.map((c, i) => [c, v[i]])) as T) : [];
}

export interface Resumen {
  pedidos: number;
  gastado: number;
  promedio: number;
  masPedidos: { nombre: string; unidades: number; veces: number }[];
}

// El resumen de Mis pedidos, todo con SQL.
export async function resumenDePedidos(pedidos: PedidoGuardado[]): Promise<Resumen> {
  const db = armarBase(await cargarMotor(), pedidos);
  try {
    const [totales] = filas<Omit<Resumen, 'masPedidos'>>(db, `
      SELECT COUNT(*) AS pedidos, ROUND(COALESCE(SUM(total), 0), 2) AS gastado,
             ROUND(COALESCE(AVG(total), 0), 2) AS promedio
      FROM pedidos`);
    // Lo que más se pide: las líneas unidas a su pedido (JOIN), sumadas por
    // producto (GROUP BY) y de más a menos unidades.
    const masPedidos = filas<Resumen['masPedidos'][number]>(db, `
      SELECT l.nombre AS nombre, SUM(l.cantidad) AS unidades, COUNT(DISTINCT p.numero) AS veces
      FROM lineas l JOIN pedidos p ON p.numero = l.numero
      GROUP BY l.nombre
      ORDER BY unidades DESC, l.nombre ASC
      LIMIT 3`);
    return { ...totales, masPedidos };
  } finally {
    db.close();
  }
}

// La base entera como archivo .sqlite (los bytes, para descargarlos).
export async function baseComoArchivo(pedidos: PedidoGuardado[]): Promise<Uint8Array> {
  const db = armarBase(await cargarMotor(), pedidos);
  try {
    return db.export();
  } finally {
    db.close();
  }
}
