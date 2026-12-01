import { Routes } from '@angular/router';

// Rutas de la tienda. Las vistas se migran en los pasos 3 a 5 (inicio,
// nosotros, contacto, tienda por categoría, canasta, pedido y cuenta).
export const STORE_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'El Tradicional',
    loadComponent: () => import('./inicio/inicio').then((m) => m.Inicio),
  },
];
