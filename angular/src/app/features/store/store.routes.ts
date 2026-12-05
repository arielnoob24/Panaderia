import { inject } from '@angular/core';
import { Routes, UrlMatcher, UrlSegment } from '@angular/router';
import { CatalogoService } from '../../core/catalogo/catalogo.service';
import { CATEGORIAS } from '../../core/catalogo/producto';

// "/tienda" y "/tienda/:categoria" son UNA sola ruta: así el catálogo no se
// vuelve a crear al cambiar de categoría (como en React). Una categoría que
// no existe no coincide y cae en la 404.
// Equivalencia con React: /tienda-catalogo -> /tienda, /tienda-panes ->
// /tienda/panes, /tienda-dulces -> /tienda/dulces y /tienda-bebidas-frias ->
// /tienda/bebidas-frias.
export const rutaTienda: UrlMatcher = (segmentos: UrlSegment[]) => {
  if (segmentos[0]?.path !== 'tienda') return null;
  if (segmentos.length === 1) return { consumed: segmentos };
  if (segmentos.length === 2 && CATEGORIAS.some((c) => c.id === segmentos[1].path)) {
    return { consumed: segmentos, posParams: { categoria: segmentos[1] } };
  }
  return null;
};

// Las páginas de la tienda, dentro del marco (cabecera). Nosotros, contacto
// y la cuenta llegan en sus pasos.
export const STORE_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./inicio/inicio').then((m) => m.Inicio),
  },
  {
    matcher: rutaTienda,
    // El catálogo se pide antes de mostrar la tienda (como main.jsx de
    // React, que espera al catálogo antes de pintar). Nunca falla: si la
    // API no contesta, usa el respaldo.
    resolve: { cargado: () => inject(CatalogoService).cargar().then(() => true) },
    loadComponent: () => import('./catalogo/catalogo').then((m) => m.Catalogo),
  },
  {
    // La ruta comodín (404), la última.
    path: '**',
    title: 'Página no encontrada · El Tradicional',
    loadComponent: () => import('../../shared/no-encontrada/no-encontrada').then((m) => m.NoEncontrada),
  },
];
