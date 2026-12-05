import { inject, signal } from '@angular/core';
import { PedidoGuardado } from '../../../core/almacenamiento/historial';
import { AuthService } from '../../../core/auth/auth.service';
import { PedidosService } from '../../../core/pedido/pedidos.service';

// ---- Los pedidos de la cuenta abierta -----------------------------------------------
// Como frontend/src/cuenta/usePedidosGuardados.js: los de la base (GET
// /pedidos) y los que solo están en este navegador, el más nuevo primero. Se
// leen cada vez que se crea quien los pide (entre una visita y otra puede
// haberse pagado uno). null mientras se leen, para no enseñar "todavía no
// has hecho ningún pedido" un instante. Se llama en el inicializador de un campo.
export function pedidosGuardados() {
  const lista = signal<PedidoGuardado[] | null>(null);
  const correo = inject(AuthService).cuenta()?.correo ?? '';
  void inject(PedidosService).deLaCuenta(correo).then((p) => lista.set(p));
  return lista;
}
