// ---- Enter avanza ------------------------------------------------------------------
// Como frontend/src/cuenta/useEnterAvanza.js: Enter en un campo pasa al
// siguiente; en el último hace la acción del botón. Se salta lo escondido o
// apagado. Va en el (keydown) de la caja del formulario.
const CAMPOS = 'input:not([type="radio"]):not([type="checkbox"]):not([type="hidden"]), select';

export function enterAvanza(e: KeyboardEvent, caja: HTMLElement, alFinal: () => void): void {
  const objetivo = e.target as HTMLElement;
  if (e.key !== 'Enter' || e.isComposing || objetivo.tagName === 'TEXTAREA') return;
  const campos = [...caja.querySelectorAll<HTMLInputElement>(CAMPOS)]
    .filter((c) => !c.disabled && !c.closest('[hidden]'));
  const i = campos.indexOf(objetivo as HTMLInputElement);
  if (i < 0) return;
  e.preventDefault();
  const siguiente = campos[i + 1];
  if (siguiente) siguiente.focus();
  else alFinal();
}
