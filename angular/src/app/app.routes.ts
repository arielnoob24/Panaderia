import { Routes } from '@angular/router';

// Todo va dentro del marco de la tienda (la cabecera), como en React: las
// páginas, la cuenta, el panel (/admin) y la 404. Cada página es su propio
// paquete (lazy loading); el panel solo se descarga con el rol (store.routes.ts).
export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/store/marco/marco-tienda').then((m) => m.MarcoTienda),
    loadChildren: () => import('./features/store/store.routes').then((m) => m.STORE_ROUTES),
  },
];
