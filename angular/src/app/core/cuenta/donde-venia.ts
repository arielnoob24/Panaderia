// ---- De dónde se viene a la cuenta -----------------------------------------------
// Copia de frontend/src/comun/dondeVenia.js. Las vistas de "Tu cuenta" (Mis
// datos, Mis pedidos, Mis favoritos, Mi canasta predeterminada y Forma de
// pago) se ven sin la cabecera: son una hoja aparte, y lo que llevan arriba
// es un "Volver" a la última dirección que no era de la cuenta (o a la
// portada, si la página se abrió ya en la cuenta). Entrar, crear, verificar
// y recuperar conservan la cabecera: no son de la cuenta, son la puerta.
export const SIN_CABECERA = new Set(['/cuenta', '/cuenta/pedidos', '/cuenta/favoritos', '/cuenta/canasta', '/cuenta/pago']);

let ultima = '/';

// Se llama con cada dirección nueva; solo se queda con las de fuera de la cuenta.
export function recordarSitio(ruta: string): void {
  if (!ruta.startsWith('/cuenta')) ultima = ruta;
}

export const sitioDeAntes = (): string => ultima;

// "Ir a pagar" sin sesión lleva a la cuenta con { pagar: true } en el
// estado de la navegación; al terminar de entrar se vuelve a pagar.
export const vieneDePagar = (): boolean => !!(history.state as { pagar?: boolean } | null)?.pagar;
