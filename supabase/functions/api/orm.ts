// ---- El ORM: Drizzle sobre PostgreSQL -----------------------------------
// Mapea las tablas del catalogo a objetos de TypeScript: cada tabla es un
// modelo (pgTable), las llaves foraneas son relaciones (relations) y una
// consulta se escribe sobre los modelos, no sobre texto SQL.
//
// Solo cubre el catalogo (lectura). Pedidos y cuenta siguen en las funciones
// SQL de la base (fn_pedidos_registrar, ...): registrar un pedido tiene que ser
// atomico y con sus reglas dentro de la base, y eso un ORM no lo mejora.
//
// Las relaciones se llaman como las tablas (categorias, etiquetas,
// productos_tamanos, tamanos) para que lo que devuelve tenga la misma forma
// que lo que devolvia supabase-js y aProducto() no cambie.
import { boolean, char, numeric, pgTable, smallint, varchar } from "npm:drizzle-orm@0.44.7/pg-core";
import { relations } from "npm:drizzle-orm@0.44.7";
import { drizzle } from "npm:drizzle-orm@0.44.7/postgres-js";
import postgres from "npm:postgres@3.4.7";

// ---- Modelos: una tabla, un modelo --------------------------------------
export const categoriasT = pgTable("categorias", {
  cat_codigo: char("cat_codigo", { length: 6 }).primaryKey(),
  cat_slug: varchar("cat_slug", { length: 40 }).notNull(),
});

export const etiquetasT = pgTable("etiquetas", {
  eti_codigo: char("eti_codigo", { length: 6 }).primaryKey(),
  eti_texto: varchar("eti_texto", { length: 30 }).notNull(),
  eti_color: varchar("eti_color", { length: 10 }).notNull(),
});

export const tamanosT = pgTable("tamanos", {
  tam_codigo: char("tam_codigo", { length: 6 }).primaryKey(),
  tam_descripcion: varchar("tam_descripcion", { length: 20 }).notNull(),
});

export const productosT = pgTable("productos", {
  pro_codigo: char("pro_codigo", { length: 6 }).primaryKey(),
  cat_codigo: char("cat_codigo", { length: 6 }).notNull(),
  eti_codigo: char("eti_codigo", { length: 6 }),
  pro_nombre: varchar("pro_nombre", { length: 80 }).notNull(),
  pro_foto: varchar("pro_foto", { length: 150 }).notNull(),
  pro_textoalternativo: varchar("pro_textoalternativo", { length: 200 }).notNull(),
  pro_disponible: boolean("pro_disponible").notNull(),
  pro_destacado: boolean("pro_destacado").notNull(),
});

export const productosTamanosT = pgTable("productos_tamanos", {
  pro_codigo: char("pro_codigo", { length: 6 }).notNull(),
  tam_codigo: char("tam_codigo", { length: 6 }).notNull(),
  pta_precio: numeric("pta_precio", { precision: 8, scale: 2 }).notNull(),
  pta_orden: smallint("pta_orden").notNull(),
});

// ---- Relaciones: las llaves foraneas, declaradas una vez ----------------
export const relacionesProductos = relations(productosT, ({ one, many }) => ({
  categorias: one(categoriasT, { fields: [productosT.cat_codigo], references: [categoriasT.cat_codigo] }),
  etiquetas: one(etiquetasT, { fields: [productosT.eti_codigo], references: [etiquetasT.eti_codigo] }),
  productos_tamanos: many(productosTamanosT),
}));

// El lado contrario del "many" de arriba: Drizzle lo necesita para saber con
// que columna se une cada tamano a su producto.
export const relacionesProductosTamanos = relations(productosTamanosT, ({ one }) => ({
  producto: one(productosT, { fields: [productosTamanosT.pro_codigo], references: [productosT.pro_codigo] }),
  tamanos: one(tamanosT, { fields: [productosTamanosT.tam_codigo], references: [tamanosT.tam_codigo] }),
}));

const esquema = {
  categoriasT, etiquetasT, tamanosT, productosT, productosTamanosT,
  // El nombre de la clave es el de la tabla que ve findMany.
  productos: productosT, relacionesProductos, relacionesProductosTamanos,
};

// ---- La conexion --------------------------------------------------------
// Supabase pone SUPABASE_DB_URL solo, en su servidor. Una sola conexion por
// instancia de la funcion, y sin sentencias preparadas (el pooler no las
// admite). Se abre la primera vez que se pide, no al arrancar: si la base
// no contesta, que falle la consulta y no toda la API.
let _db: ReturnType<typeof drizzle<typeof esquema>> | null = null;
const base = () => {
  if (!_db) {
    const cliente = postgres(Deno.env.get("SUPABASE_DB_URL")!, { max: 1, prepare: false, connect_timeout: 3 });
    _db = drizzle(cliente, { schema: esquema });
  }
  return _db;
};

// ---- Consulta: el catalogo ----------------------------------------------
// Cada producto con su categoria, su sello y sus tamanos (con el nombre del
// tamano), en el orden en que se cargaron: es el de "Recomendados".
export const catalogoConOrm = () =>
  base().query.productos.findMany({
    with: {
      categorias: true,
      etiquetas: true,
      productos_tamanos: { with: { tamanos: true } },
    },
    orderBy: (p, { asc }) => [asc(p.pro_codigo)],
  });
