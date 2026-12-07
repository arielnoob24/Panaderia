import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { AvisosService } from '../../../core/avisos.service';
import { destinoAlEntrar, vieneDePagar } from '../../../core/cuenta/donde-venia';
import { PedidoService } from '../../../core/pedido/pedido.service';

// ---- Lo que pasa al quedar dentro -----------------------------------------------
// Como frontend/src/cuenta/useTerminarEntrada.js, se venga de entrar, de
// verificar el correo o de recuperar la contraseña:
//   - la dirección de la cuenta pasa al pedido si el pedido no tiene
//     ninguna (lo escrito manda);
//   - si se venía de "Ir a pagar" y la canasta tiene algo, a /confirmar; si
//     no, a la página que se pidió o desde la que se fue a entrar (la portada
//     si se entró directamente). Con replace: Atrás no vuelve a un formulario;
//   - se anuncia quién entró.
// Se llama en el inicializador de un campo (necesita inject).
export function terminarEntrada() {
  const pedido = inject(PedidoService);
  const router = inject(Router);
  const avisos = inject(AvisosService);
  return (direccion: string, aviso: string): void => {
    if (direccion && !pedido.entrega().direccion) pedido.hacer({ tipo: 'entrega', campo: 'direccion', valor: direccion });
    const destino = vieneDePagar() && pedido.lineas().length ? '/confirmar' : destinoAlEntrar();
    void router.navigateByUrl(destino, { replaceUrl: true });
    avisos.avisar(aviso);
  };
}
