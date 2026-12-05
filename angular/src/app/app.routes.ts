import { Routes } from '@angular/router';

// Tienda y panel, cada uno en su propio paquete (lazy loading).
// - /admin: el panel, sin la cabecera de la tienda. En el paso 7 lleva el
//   guard de rol como canMatch, para que sin el rol ni se descargue.
// - todo lo demás: el marco de la tienda (cabecera) con sus páginas hijas,
//   incluida la 404, que así también lleva la cabecera.
export const routes: Routes = [
  {
    path: 'admin',
    loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
  },
  {
    path: '',
    loadComponent: () => import('./features/store/marco/marco-tienda').then((m) => m.MarcoTienda),
    loadChildren: () => import('./features/store/store.routes').then((m) => m.STORE_ROUTES),
  },
];
