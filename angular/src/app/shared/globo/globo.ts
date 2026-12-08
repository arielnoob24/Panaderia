import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject } from '@angular/core';

const ESPERA_TIP = 500;

// ---- El cuadrito que sale al dejar el cursor quieto ---------------------------------
// Como frontend/src/comun/Globo.jsx, con la misma lógica: hay botones que son
// solo un dibujo (la canasta, el corazón, el + y el −). El cuadrito dice qué
// hacen, sin estorbar: con el ratón, solo si el cursor se queda medio
// segundo; con el teclado, en cuanto se llega. Es uno solo para toda la
// página y lo pide cualquier cosa con data-tip.
// Se maneja a mano (no con señales): se mueve con cada desplazamiento y
// repintarlo por estado sería repintar a cada píxel.
// Cumple WCAG 1.4.13: se puede llevar el cursor encima para leerlo y Escape
// lo esconde sin cerrar nada más.
@Component({
  selector: 'app-globo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'globo', role: 'tooltip', id: 'globo-ayuda', hidden: '' },
  template: '',
})
export class Globo {
  constructor() {
    const globo = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destruir = inject(DestroyRef);
    afterNextRender(() => {
      let relojTip = 0;
      let relojOcultar = 0;
      let conTip: HTMLElement | null = null;
      const tipDe = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLElement>('[data-tip]') : null);
      const dentro = (t: EventTarget | null) => t instanceof Node && globo.contains(t);

      const esconderTip = () => {
        window.clearTimeout(relojTip);
        if (!conTip) return;
        conTip.removeAttribute('aria-describedby');
        conTip = null;
        globo.classList.remove('is-open');
        // Se oculta del todo al acabar el desvanecido.
        relojOcultar = window.setTimeout(() => { if (!conTip) globo.hidden = true; }, 160);
      };

      const colocarTip = (quien: HTMLElement) => {
        const c = quien.getBoundingClientRect();
        globo.hidden = false;
        const g = globo.getBoundingClientRect();
        const margen = 8;
        // Encima de lo que se señala; si no cabe arriba, debajo.
        const arriba = c.top - g.height - 10;
        const cabeArriba = arriba > margen;
        globo.style.top = `${(cabeArriba ? arriba : c.bottom + 10) + window.scrollY}px`;
        globo.classList.toggle('is-abajo', !cabeArriba);
        // Centrado, sin salirse por los lados.
        const x = c.left + c.width / 2 - g.width / 2;
        globo.style.left = `${Math.max(margen, Math.min(x, window.innerWidth - g.width - margen)) + window.scrollX}px`;
      };

      const mostrarTip = (quien: HTMLElement, yaMismo: boolean) => {
        const texto = quien.dataset['tip'];
        if (!texto) return;
        window.clearTimeout(relojTip);
        const abrir = () => {
          conTip = quien;
          globo.textContent = texto;
          quien.setAttribute('aria-describedby', globo.id);
          colocarTip(quien);
          globo.classList.add('is-open');
        };
        if (yaMismo) abrir(); else relojTip = window.setTimeout(abrir, ESPERA_TIP);
      };

      // Si lo pidió el teclado, el ratón no manda sobre él (al desplazarse
      // bajo un cursor quieto saltan mouseover y mouseout solos).
      const mandaElTeclado = () => !!conTip && document.activeElement === conTip;

      // Con el dedo no hay "dejar el cursor quieto": el toque dispara un
      // mouseover de imitación y el globo tapaba lo de al lado (el corazón
      // de la ficha). Se mira el tipo de puntero, no (hover: hover), que en
      // portátiles táctiles miente.
      let ultimoToque = -Infinity;
      const alEntrar = (e: MouseEvent) => {
        if (performance.now() - ultimoToque < 800) return;
        if (dentro(e.target)) return; // leerlo con el cursor encima no lo cierra
        const quien = tipDe(e.target);
        if (quien === conTip || mandaElTeclado()) return;
        esconderTip();
        if (quien) mostrarTip(quien, false);
      };
      const alSalir = (e: MouseEvent) => {
        const quien = tipDe(e.target);
        const a = e.relatedTarget;
        if (!quien || (a instanceof Node && quien.contains(a)) || dentro(a)) return;
        if (!mandaElTeclado()) esconderTip();
      };
      // Al tabular sí sale; al pulsar con el ratón no (taparía lo que se usa).
      let llegoConRaton = false;
      const alApuntar = (e: PointerEvent) => {
        llegoConRaton = true;
        if (e.pointerType === 'touch' || e.pointerType === 'pen') { ultimoToque = performance.now(); esconderTip(); }
      };
      // Escape solo lo esconde: se ataja en la captura, antes de que cierre
      // también la canasta.
      const alTeclear = (e: KeyboardEvent) => {
        llegoConRaton = false;
        if (e.key !== 'Escape' || !conTip) return;
        esconderTip();
        e.stopPropagation();
      };
      const alEnfocar = (e: FocusEvent) => {
        const quien = tipDe(e.target);
        if (!quien) return;
        if (llegoConRaton) esconderTip(); else mostrarTip(quien, true);
      };
      // Si la página se mueve debajo: con el foco ahí, lo sigue; si no, se va.
      const seguirOEsconder = () => {
        if (!conTip) return;
        if (document.activeElement === conTip) colocarTip(conTip); else esconderTip();
      };

      document.addEventListener('mouseover', alEntrar);
      document.addEventListener('mouseout', alSalir);
      document.addEventListener('pointerdown', alApuntar, true);
      document.addEventListener('keydown', alTeclear, true);
      document.addEventListener('focusin', alEnfocar);
      document.addEventListener('focusout', esconderTip);
      window.addEventListener('scroll', seguirOEsconder, { passive: true });
      window.addEventListener('resize', seguirOEsconder, { passive: true });
      destruir.onDestroy(() => {
        window.clearTimeout(relojTip);
        window.clearTimeout(relojOcultar);
        document.removeEventListener('mouseover', alEntrar);
        document.removeEventListener('mouseout', alSalir);
        document.removeEventListener('pointerdown', alApuntar, true);
        document.removeEventListener('keydown', alTeclear, true);
        document.removeEventListener('focusin', alEnfocar);
        document.removeEventListener('focusout', esconderTip);
        window.removeEventListener('scroll', seguirOEsconder);
        window.removeEventListener('resize', seguirOEsconder);
      });
    });
  }
}
