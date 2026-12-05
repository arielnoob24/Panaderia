// ---- El cerco del foco de la canasta ---------------------------------------
// Como frontend/src/comun/useAtraparFoco.js. Mientras la canasta está abierta:
//   - Tab y Mayús+Tab dan la vuelta dentro de ella (y de la barra de
//     deshacer, que vive fuera del panel pero se tiene que alcanzar).
//   - La página de detrás queda "inert": ni el tabulador ni el lector de
//     pantalla entran en ella.

// Lo que el tabulador puede alcanzar. Lo escondido no cuenta (offsetParent
// nulo es como se nota que no está en pantalla).
const FOCOS = 'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export const focosDe = (caja: HTMLElement): HTMLElement[] =>
  [...caja.querySelectorAll<HTMLElement>(FOCOS)].filter((el) => el.offsetParent !== null
    && !(el as HTMLButtonElement).disabled && el.getAttribute('aria-disabled') !== 'true' && !el.closest('[inert]'));

// Tab dentro de las cajas: del último al primero y al revés. Si el foco
// acabó fuera (porque se escondió el botón que lo tenía), vuelve dentro.
export function cercarTab(e: KeyboardEvent, cajas: (HTMLElement | undefined)[]): void {
  const vivas = cajas.filter((c): c is HTMLElement => !!c);
  const focos = vivas.flatMap(focosDe);
  if (!focos.length) return;
  const primero = focos[0];
  const final = focos[focos.length - 1];
  const dentro = vivas.some((caja) => caja.contains(document.activeElement));
  if (!dentro) {
    e.preventDefault();
    (e.shiftKey ? final : primero).focus();
    return;
  }
  if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); final.focus(); }
  else if (!e.shiftKey && document.activeElement === final) { e.preventDefault(); primero.focus(); }
}

// La cabecera y el <main> se apagan mientras haya algún panel abierto. Se
// buscan por clase e id, como en React, porque son de otros componentes.
const panelesAbiertos = new Set<HTMLElement>();

export function apagarDetras(panel: HTMLElement, apagado: boolean): void {
  if (apagado) panelesAbiertos.add(panel); else panelesAbiertos.delete(panel);
  const hayPanel = panelesAbiertos.size > 0;
  [document.querySelector<HTMLElement>('.site-header'), document.getElementById('contenido')]
    .forEach((zona) => { if (zona) zona.inert = hayPanel; });
}
