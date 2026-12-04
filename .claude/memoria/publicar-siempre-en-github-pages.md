---
name: publicar-siempre-en-github-pages
description: "Desde 2026-10-21 se trabaja directo en `main` (commit + push sin preguntar, cada push publica en Pages); `mejoras` ya no se usa"
metadata:
  type: feedback
---

El 2026-10-21, después de fusionar `mejoras` en `main`, el usuario pidió trabajar ya solo en la rama principal. Se commitea y se pushea a `main` sin preguntar, y cada push publica en GitHub Pages (https://arielnoob24.github.io/Panaderia/). Historia: hasta el 2026-10-19 era directo a `main`; del 19 al 21 se usó la rama `mejoras` para no tocar lo presentado.

**Why:** el usuario quiere que todo quede subido y publicado sin tener que pedirlo ni fusionar.

**How to apply:** comprobar `git branch --show-current` (= main) antes de commitear. Seguir la skill `publicar`; como cada push publica, el CI local no se salta nunca. Commitear solo lo propio por nombre ([[nunca-commit-a-hay-otras-sesiones]]).
