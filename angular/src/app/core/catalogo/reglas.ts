import { Producto } from './producto';

// ---- Las reglas del catálogo -------------------------------------------
// revisar() y normalizar() de frontend/src/servicios/reglasCatalogo.js, las
// mismas reglas: un producto que pasa allá pasa aquí. Se comprueba al
// cargar, no al pintar: si una ficha viene mal escrita se sabe de golpe y
// con su nombre.

// Lo que llega de la API (o del respaldo) antes de revisarlo.
type Crudo = Record<string, unknown>;

export function revisar(dato: unknown, i: number): void {
  const p = dato as Crudo;
  const donde = p && typeof p['nombre'] === 'string' && p['nombre'] ? `"${p['nombre']}"` : `el producto número ${i + 1}`;
  if (!p || typeof p !== 'object') throw new Error(`${donde} no es un producto`);
  if (typeof p['nombre'] !== 'string' || !p['nombre'].trim()) throw new Error(`a ${donde} le falta el nombre`);
  if (typeof p['categoria'] !== 'string' || !p['categoria'].trim()) throw new Error(`a ${donde} le falta la categoría`);
  if (typeof p['precio'] !== 'number' || !Number.isFinite(p['precio']) || p['precio'] < 0) {
    throw new Error(`${donde} no tiene un precio válido`);
  }
  // La foto es la raíz del nombre, sin ancho ni extensión.
  if (typeof p['foto'] !== 'string' || !p['foto']) throw new Error(`a ${donde} le falta la foto`);
  if (/\.(jpg|jpeg|png|webp|avif)$/i.test(p['foto'])) {
    throw new Error(`la foto de ${donde} lleva extensión: va la raíz, sin ancho ni .jpg`);
  }
  // Sin alt, quien usa lector de pantalla no sabe qué hay en la foto.
  if (typeof p['alt'] !== 'string' || !p['alt'].trim()) throw new Error(`a ${donde} le falta el texto alternativo`);
  const tamanos = p['tamanos'];
  if (tamanos !== undefined && (!Array.isArray(tamanos) || !tamanos.length)) {
    throw new Error(`los tamaños de ${donde} no son una lista`);
  }
  for (const t of (tamanos as Crudo[] | undefined) ?? []) {
    if (!t || typeof t['valor'] !== 'string' || typeof t['precio'] !== 'number' || !Number.isFinite(t['precio'])) {
      throw new Error(`un tamaño de ${donde} está incompleto`);
    }
  }
  if (p['destacado'] !== undefined && typeof p['destacado'] !== 'boolean') {
    throw new Error(`"destacado" de ${donde} tiene que ser true o false`);
  }
  // El precio de la ficha es el del primer tamaño: si no coincidieran, la
  // ficha diría un precio y la canasta cobraría otro.
  if (Array.isArray(tamanos) && (tamanos[0] as Crudo)['precio'] !== p['precio']) {
    throw new Error(`en ${donde} el precio no es el del primer tamaño`);
  }
}

// Lo que falta se rellena con su valor de siempre: sin "disponible" está
// disponible, y sin tamaños viene en uno solo. Se llama después de revisar().
export function normalizar(dato: unknown): Producto {
  const p = dato as Crudo;
  const etiqueta = p['etiqueta'] as Producto['etiqueta'] | undefined;
  const cuanto = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : null);
  const existencia = cuanto(p['existencia']);
  const tamanos = ((p['tamanos'] as Crudo[] | undefined) ?? []).map((t) => ({
    valor: t['valor'] as string, precio: t['precio'] as number, existencia: cuanto(t['existencia']),
  }));
  return {
    nombre: (p['nombre'] as string).trim(),
    categoria: (p['categoria'] as string).trim(),
    precio: p['precio'] as number,
    foto: p['foto'] as string,
    alt: (p['alt'] as string).trim(),
    // Lo que no se vende, o de lo que hoy no queda nada, está agotado.
    disponible: p['disponible'] !== false && existencia !== 0,
    existencia,
    destacado: p['destacado'] === true,
    etiqueta: etiqueta && etiqueta.texto ? etiqueta : null,
    tamanos,
  };
}

// Revisa y normaliza la lista entera. Lanza con el nombre del producto.
export function leerCatalogo(datos: unknown, origen: string): Producto[] {
  const crudos = Array.isArray(datos) ? datos : (datos as Crudo | null)?.['productos'];
  if (!Array.isArray(crudos) || !crudos.length) throw new Error(`${origen} no trae ningún producto`);
  crudos.forEach(revisar);
  return crudos.map(normalizar);
}
