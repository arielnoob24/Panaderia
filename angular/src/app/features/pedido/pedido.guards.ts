import { inject } from '@angular/core';
import { CanActivateFn, RedirectCommand, Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { PedidoService } from '../../core/pedido/pedido.service';

// ---- Los guards del pedido ----------------------------------------------------------
// Como Confirmar.jsx y Comprobante.jsx de React: se mira al entrar y no
// después, y si no toca, a la portada sin dejar rastro en Atrás.

const aLaPortada = (router: Router) => new RedirectCommand(router.parseUrl('/'), { replaceUrl: true });

/** /confirmar: una cuenta con el correo verificado y algo en la canasta. */
export const confirmarGuard: CanActivateFn = () => {
  const ok = inject(AuthService).dentro() && inject(PedidoService).lineas().length > 0;
  return ok || aLaPortada(inject(Router));
};

/** /comprobante: un recibo que enseñar (si se recargó en otra página, no lo hay). */
export const comprobanteGuard: CanActivateFn = () => !!inject(PedidoService).recibo() || aLaPortada(inject(Router));
