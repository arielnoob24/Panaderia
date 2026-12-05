import { DestroyRef, inject, signal } from '@angular/core';

// ---- Un reloj de segundos ------------------------------------------------------------
// La cuenta atrás de "Enviar otro código en 42s": una signal con la hora que
// se pone al día cada segundo mientras la vista existe.
export function reloj() {
  const ahora = signal(Date.now());
  const id = window.setInterval(() => ahora.set(Date.now()), 1000);
  inject(DestroyRef).onDestroy(() => window.clearInterval(id));
  return ahora;
}
