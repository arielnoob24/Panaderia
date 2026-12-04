---
name: nunca-commit-a-hay-otras-sesiones
description: "En este repo trabajan varias sesiones a la vez; commitear solo los archivos propios por nombre, nunca git commit -a"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 705f393f-09a3-477c-8df9-3a7813b3fa3e
  modified: 2026-10-21T12:47:58.975Z
---

Nunca usar `git commit -a` ni `git add .` en este repo: hacer `git add <archivo>` con los archivos que tocó esta sesión y revisar `git status` antes.

**Why:** el 2026-10-20 otra sesión estaba separando `checkout.js` (con `cobro.js` aún sin trackear) y un `commit -a` subió su trabajo a medias a `mejoras`; el CI falló hasta revertirlo solo en el índice.

**Ojo, `git add <archivo> && git commit` tampoco basta**: el commit se lleva todo lo que otro agente o sesión ya tenía en el índice (staged). Usar `git commit -m ... -- <archivo>` (solo esa ruta) o mirar `git diff --cached --stat` antes. El 2026-10-21 un commit "Plan: ..." se llevó 19 archivos staged de `frontend` a `mejoras`.

**How to apply:** archivos que aparecen modificados y que no tocaste son de otra sesión: no los commitees, no los restaures, no los borres. Ver también [[publicar-siempre-en-github-pages]].
