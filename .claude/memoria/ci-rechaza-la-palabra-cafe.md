---
name: ci-rechaza-la-palabra-cafe
description: El CI de la panaderia falla si "cafe", "cafeteria" o "coctel" aparecen en index.html, styles.css, productos.json o js/*.js, incluso dentro de un comentario
metadata:
  type: project
---

El workflow "Validar y publicar sitio" hace un grep de `cocktail|coctel|cóctel|cafeter[ií]a|caf[eé]` sobre index.html, assets/styles.css, data/productos.json y js/*.js, y si encuentra algo no publica. Cuenta también lo que está en un comentario.

**Why:** el 2026-10-05 un comentario de ejemplo ("quien escribe cafe...") tumbó el despliegue, y Pages se quedó sin actualizar.

**How to apply:** no usar esas palabras ni en ejemplos. Después de cada push, revisar `gh run list --limit 1` antes de decir que ya está publicado. Ver [[publicar-siempre-en-github-pages]].
