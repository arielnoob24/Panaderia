import { Routes } from '@angular/router';

// Las páginas de la tienda, dentro del marco (cabecera). Las vistas llegan
// en los pasos 4 y 5 (inicio, tienda por categoría, detalle, canasta y
// pedido); nosotros, contacto y la cuenta, después.
export const STORE_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'El Tradicional | Panadería & Pastelería',
    loadComponent: () => import('./inicio/inicio').then((m) => m.Inicio),
  },
  {
    // La ruta comodín (404), la última.
    path: '**',
    title: 'Página no encontrada · El Tradicional',
    loadComponent: () => import('../../shared/no-encontrada/no-encontrada').then((m) => m.NoEncontrada),
  },
];
