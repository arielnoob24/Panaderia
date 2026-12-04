---
name: no-fiarse-de-hover-media-query
description: "En el equipo del usuario el hover del menu Tienda no funcionaba con matchMedia('(hover: hover) and (pointer: fine)'); hay que mirar e.pointerType en cada evento"
metadata:
  node_type: memory
  type: project
  originSessionId: 4525bc6a-f3cb-40f4-809b-727d019faaf4
  modified: 2026-10-07T15:03:40.560Z
---

El 2026-10-07 el usuario dijo que Tienda ya no se desplegaba al pasar el puntero, aunque en Edge automatizado si lo hacia. Se reprodujo simulando un portatil tactil (hover: none, pointer: coarse): con esa media query falsa, ni el JS ni el CSS de respaldo asomaban la lista. Antes no se notaba porque el clic en Tienda abria la lista. Se arreglo en `js/ui.js` con `pointerenter`/`pointerleave` mirando `e.pointerType` (mouse o pen).

**Why:** lo mas probable es que su portatil tenga pantalla tactil y el navegador diga que no hay raton aunque lo haya. No esta confirmado.

**How to apply:** para cualquier comportamiento de pasar el puntero, no depender de `(hover: hover)`/`(pointer: fine)` ni en JS ni en CSS. Usar eventos `pointer*` con `pointerType`. Cuando algo funciona en la prueba pero no en su equipo, probar tambien emulando un portatil tactil (CDP `Emulation.setEmulatedMedia`). El 2026-10-21 la revision visual vio que por lo mismo nunca habia visto el hover de las fichas (CSS bajo `(hover: hover)`); se paso a una clase `con-puntero` en `<html>` puesta por `pointerType`, porque `any-hover` tampoco es seguro. Ver [[js-en-modulos-node-check-no-basta]].
