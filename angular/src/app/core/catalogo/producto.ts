// ---- Un producto del catálogo y sus categorías ------------------------
// La forma es la de GET /productos (y la de data/productos.json del sitio
// React). Las categorías son las de frontend/src/catalogo/categorias.js.

export interface Tamano {
  valor: string;
  precio: number;
  // Cuánto queda hoy de este tamaño (null: no se sabe, como en el respaldo).
  existencia?: number | null;
}

export interface Producto {
  nombre: string;
  categoria: string;
  precio: number;
  foto: string; // raíz del archivo: "assets/img/productos/pan-redondo"
  alt: string;
  // Se vende y queda algo hoy. Sin existencia es "Agotado por hoy".
  disponible: boolean;
  // Cuánto queda hoy (null: no se sabe, como con el catálogo de respaldo).
  existencia?: number | null;
  destacado: boolean;
  etiqueta: { color: string; texto: string } | null;
  tamanos: Tamano[];
}

export interface Categoria {
  id: string;
  nombre: string;
  frase: string; // la frase en cursiva bajo el título de la tienda
}

// El orden es el de la cinta del inicio y el de "Filtrar por".
export const CATEGORIAS: Categoria[] = [
  { id: 'panes', nombre: 'Panes', frase: 'Lo que sale del horno cada mañana.' },
  { id: 'dulces', nombre: 'Dulces y pasteles', frase: 'Para endulzar la tarde.' },
  { id: 'bebidas-frias', nombre: 'Bebidas', frase: 'Para acompañar el pan.' },
];

// La frase de "Todo el catálogo", que no es una categoría.
export const FRASE_CATALOGO = 'Panes, dulces y bebidas de la casa.';

export const nombreCategoria = (id: string): string | undefined =>
  CATEGORIAS.find((c) => c.id === id)?.nombre;

export const fraseCategoria = (id: string): string =>
  CATEGORIAS.find((c) => c.id === id)?.frase ?? FRASE_CATALOGO;

// "$0.25": como se escribe el dinero en todo el sitio.
// Un negativo lleva el signo antes del dólar (-$0.50), y lo que redondea a 0 va sin signo.
export const dinero = (n: number): string => {
  const t = Math.abs(n).toFixed(2);
  return (n < 0 && t !== '0.00' ? '-$' : '$') + t;
};

// "Pan de yuca" -> "pan-de-yuca": el id de un producto sale de su nombre.
export const idDe = (nombre: string): string =>
  nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-');

// Cada foto existe en dos anchos (420 y 840 px); el navegador elige.
export const ANCHOS = [420, 840];
export const fotoDe = (p: Producto, ancho: number): string => `${p.foto}-${ancho}.jpg`;
