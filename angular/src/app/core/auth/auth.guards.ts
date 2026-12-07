import { inject } from '@angular/core';
import { CanActivateFn, CanMatchFn, RedirectCommand, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { recordarPedida, sitioDeAntes } from '../cuenta/donde-venia';

// ---- Los guards de la cuenta y del panel -----------------------------------------
// Como Desvio.jsx de React: una página de la cuenta que no corresponde lleva a
// la que sí, con replace (Atrás no vuelve a una dirección que solo rebota), y
// se lleva el "venía de pagar".
//
// El rol que miran sale del token y es solo para la interfaz: quien decide de
// verdad es la API, que vuelve a mirar el token y el permiso en cada ruta.

const vieneDePagar = (router: Router) => !!router.currentNavigation()?.extras.state?.['pagar'];

const desvio = (router: Router, a: string) =>
  new RedirectCommand(router.parseUrl(a), { replaceUrl: true, state: { pagar: vieneDePagar(router) } });

/** Mis datos, Mis pedidos, Confirmar...: sin sesión, a entrar. */
export const sesionGuard: CanActivateFn = (_ruta, estado) => {
  const router = inject(Router);
  if (inject(AuthService).dentro()) return true;
  recordarPedida(estado.url);
  return desvio(router, '/cuenta/entrar');
};

/** Entrar, crear y recuperar: con la sesión ya abierta, a la página de antes. */
export const sinSesionGuard: CanActivateFn = () => {
  const router = inject(Router);
  return !inject(AuthService).dentro() || desvio(router, sitioDeAntes());
};

/** Verificar el correo: sin una cuenta esperando su código, a entrar. */
export const pendienteGuard: CanActivateFn = () => {
  const router = inject(Router);
  const auth = inject(AuthService);
  if (auth.dentro()) return desvio(router, sitioDeAntes());
  return !!auth.pendiente() || desvio(router, '/cuenta/entrar');
};

/**
 * El panel (/admin), como canMatch: sin el rol, la ruta ni coincide, así que
 * su código ni se descarga. Sin sesión lleva a entrar; con sesión de
 * cliente pasa a la ruta siguiente, que dice que el panel no es para él.
 */
export const rolGuard: CanMatchFn = (_ruta, segmentos) => {
  const auth = inject(AuthService);
  if (!auth.dentro()) {
    recordarPedida('/' + segmentos.map((x) => x.path).join('/'));
    return desvio(inject(Router), '/cuenta/entrar');
  }
  return auth.esPersonal();
};
