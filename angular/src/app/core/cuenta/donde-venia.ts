// ---- De dónde se viene a la cuenta -----------------------------------------------
// Copia de frontend/src/comun/dondeVenia.js. Las vistas de "Tu cuenta" (Mis
// datos, Mis pedidos, Mis favoritos, Mi canasta predeterminada y Forma de
// pago) se ven sin la cabecera: son una hoja aparte, y lo que llevan arriba
// es un "Volver" a la última dirección que no era de la cuenta (o a la
// portada, si la página se abrió ya en la cuenta). Entrar, crear, verificar
// y recuperar conservan la cabecera: no son de la cuenta, son la puerta.
export const SIN_CABECERA = new Set(['/cuenta', '/cuenta/pedidos', '/cuenta/favoritos', '/cuenta/canasta', '/cuenta/pago']);

let ultima = '/';
// La página que se quiso abrir sin sesión (Mis pedidos, el panel...): al
// entrar se va ahí. La ponen los guards al desviar a entrar.
let pedida: string | null = null;

// Se llama con cada dirección nueva; solo se queda con las de fuera de la cuenta.
// Llegar a otra página de fuera olvida la que se había pedido.
export function recordarSitio(ruta: string): void {
  if (!ruta.startsWith('/cuenta')) { ultima = ruta; pedida = null; }
}

export function recordarPedida(ruta: string): void {
  pedida = ruta;
}

// Adónde se va al quedar dentro: a la página que se pidió y obligó a entrar;
// si no, a la página desde la que se fue a entrar; si se abrió entrar
// directamente, a la portada. Nunca a Mis datos si no se pidió.
export function destinoAlEntrar(): string {
  const destino = pedida ?? ultima;
  pedida = null;
  return destino;
}

export const sitioDeAntes = (): string => ultima;

// Por qué se pide entrar: la página que se quiso abrir lo dice en Entrar
// ("Inicia sesión para ver tu canasta predeterminada."). Sin página pedida, nada.
const MOTIVOS: [RegExp, string][] = [
  [/^\/cuenta\/pedidos/, 'ver tus pedidos'],
  [/^\/cuenta\/favoritos/, 'ver tus favoritos'],
  [/^\/cuenta\/canasta/, 'ver tu canasta predeterminada'],
  [/^\/cuenta\/pago/, 'ver tu forma de pago'],
  [/^\/cuenta\/?$/, 'ver tus datos'],
  [/^\/confirmar/, 'confirmar tu pedido'],
  [/^\/admin/, 'abrir el panel (con una cuenta del equipo)'],
];
export function motivoDeEntrar(ruta: string | null = pedida): string {
  const motivo = ruta ? MOTIVOS.find(([re]) => re.test(ruta.split(/[?#]/)[0]))?.[1] : undefined;
  return motivo ? `Inicia sesión para ${motivo}.` : '';
}

// "Ir a pagar" sin sesión lleva a la cuenta con { pagar: true } en el
// estado de la navegación; al terminar de entrar se vuelve a pagar.
export const vieneDePagar = (): boolean => !!(history.state as { pagar?: boolean } | null)?.pagar;
