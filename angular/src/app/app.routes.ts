import { Routes } from '@angular/router';

// Tienda y panel, cada uno en su propio paquete (lazy loading). La tienda
// trae sus rutas hijas; el panel vive en /admin y en el paso 7 lleva el
// guard de rol como canMatch, para que sin el rol ni siquiera se descargue.
export const routes: Routes = [
  {
    path: 'admin',
    loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
  },
  {
    path: '',
    loadChildren: () => import('./features/store/store.routes').then((m) => m.STORE_ROUTES),
  },
  {
    path: '**',
    title: 'Página no encontrada · El Tradicional',
    loadComponent: () => import('./shared/no-encontrada/no-encontrada').then((m) => m.NoEncontrada),
  },
];
