import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { AvisosService } from '../../../core/avisos.service';

// ---- Cerrar la sesión --------------------------------------------------------------
// Lo mismo desde Mis datos y desde la ficha de la cuenta: no borra la cuenta
// y lleva a la portada. Desde una vista de la cuenta, con replace: Atrás no
// vuelve a los datos de una sesión cerrada. Devuelve si se cambió de página.
// Se llama en el inicializador de un campo (necesita inject).
export function cerrarSesion() {
  const auth = inject(AuthService);
  const router = inject(Router);
  const avisos = inject(AvisosService);
  return (): boolean => {
    const nombre = auth.cuenta()?.nombre ?? '';
    const ruta = router.url.split(/[?#]/)[0];
    void auth.salir();
    avisos.avisar(`Cerraste la sesión de ${nombre}.`);
    if (ruta === '/') return false;
    void router.navigateByUrl('/', { replaceUrl: ruta.startsWith('/cuenta') || ruta.startsWith('/confirmar') });
    return true;
  };
}
