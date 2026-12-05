// ---- ¿Hay ratón? ---------------------------------------------------------
// Los efectos al pasar por encima van en el CSS bajo html.con-puntero (no
// con la media query hover, que falla en portátiles táctiles). Un ratón o
// un lápiz encienden la clase; un dedo la apaga, para que en el teléfono no
// quede "pegado" el efecto de lo último que se tocó.
// Es la misma idea que frontend/src/comun/puntero.js del sitio React.
const CLASE = 'con-puntero';

export function vigilarPuntero(documento: Document): void {
  const raiz = documento.documentElement;
  const mirar = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' || e.pointerType === 'pen') raiz.classList.add(CLASE);
    else if (e.pointerType === 'touch') raiz.classList.remove(CLASE);
  };
  const opciones = { passive: true, capture: true };
  const ventana = documento.defaultView;
  ventana?.addEventListener('pointermove', mirar, opciones);
  ventana?.addEventListener('pointerover', mirar, opciones);
  ventana?.addEventListener('pointerdown', mirar, opciones);
}
