import { Routes } from '@angular/router';
import { MarcoTienda } from './features/store/marco/marco-tienda';
import { STORE_ROUTES } from './features/store/store.routes';

// Todo va dentro del marco de la tienda (la cabecera), como en React: las
// páginas, la cuenta, el panel (/admin) y la 404. Cada página es su propio
// paquete (lazy loading); el panel solo se descarga con el rol (store.routes.ts).
export const routes: Routes = [
  {
    path: '',
    // El marco (cabecera, pie, canasta) está en toda página: va en el paquete
    // inicial, sin un viaje de más a la red antes de pintar.
    component: MarcoTienda,
    children: STORE_ROUTES,
  },
];
