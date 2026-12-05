// ---- "Agregar se nota aunque sea rápido" ------------------------------------
// Como frontend/src/comun/golpes.js. Tres movimientos del "− n +" de la ficha
// y de cada línea de la canasta. Son aspecto, no lógica: no cambian lo que
// se pide, y con menos movimiento no sale ninguno.
//   soltarGolpe       cada toque suelta un "+1" o "−1" que sube y se borra.
//   destellar         la pastilla se pinta de horno un momento (is-destello).
//   numeroQueEntra    el número entra deslizándose: desde abajo si creció.

// Duraciones y curvas de frontend/src/comun/movimiento.js.
const EDITORIAL = 760;
const RAPIDA = 200;
const CURVA_SUAVE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const CURVA_SALIDA = 'cubic-bezier(0.16, 1, 0.3, 1)';

export const movimientoReducido = (): boolean =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

// Lo que sube el "+1" y cuánto se aparta de lado como mucho: si salen
// varios seguidos, no se tapan del todo.
const SUBIDA = 46;
const DE_LADO = 14;

export function soltarGolpe(contenedor: HTMLElement | undefined, texto: string): void {
  if (!contenedor || movimientoReducido()) return;
  const golpe = document.createElement('span');
  golpe.className = 'card-golpe';
  golpe.textContent = texto;
  golpe.style.right = `${Math.round(Math.random() * DE_LADO)}px`;
  contenedor.append(golpe);
  const vuelo = golpe.animate?.([
    { opacity: 1, transform: 'translateY(0) scale(.9)' },
    { opacity: 0, transform: `translateY(-${SUBIDA}px) scale(1.15)` },
  ], { duration: EDITORIAL, easing: CURVA_SUAVE, fill: 'forwards' });
  if (!vuelo) { golpe.remove(); return; }
  vuelo.onfinish = () => golpe.remove();
  vuelo.oncancel = () => golpe.remove();
}

// Quitar y volver a poner la clase reinicia la animación. Al acabar se
// quita, para que el anillo del + no repita el destello al recibir el foco.
const conOyente = new WeakSet<HTMLElement>();
const alAcabar = (e: AnimationEvent) => {
  if (e.animationName === 'cantidad-destello') (e.currentTarget as HTMLElement).classList.remove('is-destello');
};

export function destellar(pastilla: HTMLElement | undefined): void {
  if (!pastilla || movimientoReducido()) return;
  if (!conOyente.has(pastilla)) {
    pastilla.addEventListener('animationend', alAcabar);
    conOyente.add(pastilla);
  }
  pastilla.classList.remove('is-destello');
  void pastilla.offsetWidth;
  pastilla.classList.add('is-destello');
}

// De 0 a algo el número ya entra con el control que se estira (CSS), a 0
// se esconde, y mientras se escribe en él el número es de quien teclea.
export function numeroQueEntra(campo: HTMLElement | undefined, era: number, n: number): void {
  if (era === n || !era || !n) return;
  if (!campo || document.activeElement === campo || movimientoReducido()) return;
  campo.animate?.([
    { opacity: 0, transform: `translateY(${n > era ? 60 : -60}%)` },
    { opacity: 1, transform: 'none' },
  ], { duration: RAPIDA, easing: CURVA_SALIDA });
}
