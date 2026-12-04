---
name: solo-servicios-gratis
description: El proyecto solo admite servicios externos con plan gratuito; nada que pida tarjeta
metadata:
  node_type: memory
  type: project
  originSessionId: cd328d5e-e954-4297-8917-fb80156b9cf7
  modified: 2026-10-05T13:20:28.908Z
---

Para este sitio solo valen servicios de plan gratuito. Lo dijo explícitamente el
2026-10-05 al pedir avisos por mensaje: "haz solo la opción que sea gratis", "la
cosa es que quiero opciones gratis".

**Why:** es un proyecto de clase, no un negocio, y no hay presupuesto. Descarta
de entrada Twilio y cualquier SMS (se cobra por mensaje), WhatsApp Business API
(exige empresa verificada) y Firebase Blaze.

**How to apply:** al proponer infraestructura, no ofrezcas opciones de pago como
alternativa "mejor" — di de frente que no hay versión gratis de eso y pasa a la
que sí la tiene. El sitio es estático en GitHub Pages (ver
[[publicar-siempre-en-github-pages]]), así que lo que entre tiene que funcionar
desde el navegador, sin servidor. El envío de correo ya resuelto así está en
CORREO_REAL.md del repo.
