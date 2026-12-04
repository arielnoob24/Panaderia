import { Routes } from '@angular/router';

// Rutas del panel (/admin). Las secciones se migran en el paso 7, con el
// guard de sesión y el de rol.
export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    title: 'Panel · El Tradicional',
    loadComponent: () => import('./panel/panel').then((m) => m.Panel),
  },
];
