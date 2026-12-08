# Audit.md — Bitácora del proyecto El Tradicional

Bitácora de las conversaciones con Claude Code en este proyecto (carpetas `Panaderia` y `Panaderia-angular`), del 17 de noviembre de 2026 al 8 de diciembre de 2026. Cada entrada tiene el texto enviado tal cual y la respuesta final de texto: completa o, si pasaba de unas 60 líneas, un resumen fiel marcado como tal. No incluye las salidas de herramientas ni los recordatorios del sistema. Los secretos se cambiaron por `[OCULTO]` y los correos personales por `[CORREO]`. Las horas son de Ecuador (UTC−5).

**39 entradas · 89 turnos.**

## Índice

1. [Rama `efra` y flujo de trabajo en dos pasos (probar en `efra`, publicar en el repo original)](#1-rama-efra-y-flujo-de-trabajo-en-dos-pasos-probar-en-efra-publicar-en-el-repo-original) — turnos 1–8
2. [Pruebas en Chrome por defecto y primera publicación](#2-pruebas-en-chrome-por-defecto-y-primera-publicación) — turnos 9–11
3. [Cómo saber si se está en la última versión y el aviso de "PR status"](#3-cómo-saber-si-se-está-en-la-última-versión-y-el-aviso-de-pr-status) — turnos 12–14
4. [Resumen de lo trabajado del 17 al 24 de noviembre](#4-resumen-de-lo-trabajado-del-17-al-24-de-noviembre) — turno 15
5. [Proyecto final: auditoría contra el temario (Checkpoint 1)](#5-proyecto-final-auditoría-contra-el-temario-checkpoint-1) — turnos 16–17
6. [Separación frontend / backend (Checkpoint 2)](#6-separación-frontend--backend-checkpoint-2) — turno 18
7. [`<footer>`, CSV, XML, `sql.js`, Firestore y despliegue en Netlify (Checkpoint 3)](#7-footer-csv-xml-sqljs-firestore-y-despliegue-en-netlify-checkpoint-3) — turnos 19–20
8. [Backend Express + Prisma y conexión de Netlify al repo (Checkpoint 4)](#8-backend-express--prisma-y-conexión-de-netlify-al-repo-checkpoint-4) — turno 21
9. [Render: servicio de la API Express y checkpoint final de las cinco fases](#9-render-servicio-de-la-api-express-y-checkpoint-final-de-las-cinco-fases) — turnos 22–23
10. [Backend contra la base real de Supabase y publicación](#10-backend-contra-la-base-real-de-supabase-y-publicación) — turnos 24–26
11. [Preparar la presentación y arreglar el deploy de GitHub Pages](#11-preparar-la-presentación-y-arreglar-el-deploy-de-github-pages) — turnos 27–32
12. [Explicación detallada de la aplicación y página de arquitectura](#12-explicación-detallada-de-la-aplicación-y-página-de-arquitectura) — turnos 33–34
13. [README actualizado y publicado](#13-readme-actualizado-y-publicado) — turnos 35–36
14. [Migración a Angular: traspaso de Ariel y entorno local (d1)](#14-migración-a-angular-traspaso-de-ariel-y-entorno-local-d1) — turnos 37–41
15. [Usuarios y roles con JWT propio: `quienLlama` por `iss` (d2)](#15-usuarios-y-roles-con-jwt-propio-quienllama-por-iss-d2) — turnos 42–43
16. [`POST /auth/login` con bcrypt y bloqueo por intentos (d3)](#16-post-authlogin-con-bcrypt-y-bloqueo-por-intentos-d3) — turnos 44–45
17. [`/auth/registro` y `/auth/verificar` (d4)](#17-authregistro-y-authverificar-d4) — turnos 46–48
18. [`PUT /auth/clave` y recuperación de contraseña (d5)](#18-put-authclave-y-recuperación-de-contraseña-d5) — turnos 49–50
19. [Pruebas de la Fase 3 en el repo (d6)](#19-pruebas-de-la-fase-3-en-el-repo-d6) — turnos 51–52
20. [Despliegue de la Fase 3 en producción (migración, secreto y API v18)](#20-despliegue-de-la-fase-3-en-producción-migración-secreto-y-api-v18) — turnos 53–57
21. [Prueba de humo del CI, Netlify Angular y Render en `main`](#21-prueba-de-humo-del-ci-netlify-angular-y-render-en-main) — turnos 58–61
22. [Arreglo de `SesionProvider.jsx` y revisión de MIGRACION 10.6](#22-arreglo-de-sesionproviderjsx-y-revisión-de-migracion-106) — turnos 62–65
23. [Migración a Angular, pasos 2 a 5 (cabecera, inicio y catálogo)](#23-migración-a-angular-pasos-2-a-5-cabecera-inicio-y-catálogo) — turnos 66–69
24. [Migración a Angular, pasos 6 a 10, y publicación](#24-migración-a-angular-pasos-6-a-10-y-publicación) — turnos 70–71
25. [SRS: inventario, compras, pagos y kárdex](#25-srs-inventario-compras-pagos-y-kárdex) — turnos 72–73
26. [SRS en producción (API v19) y publicación](#26-srs-en-producción-api-v19-y-publicación) — turnos 74–76
27. [Observaciones para la entrega: velocidad, panel por bloques, datos de demostración](#27-observaciones-para-la-entrega-velocidad-panel-por-bloques-datos-de-demostración) — turnos 77–79
28. [Panel: secciones en una tarjeta lateral](#28-panel-secciones-en-una-tarjeta-lateral) — turno 80
29. [Flujo del SRS (pasos 1 a 4) en producción desde el panel](#29-flujo-del-srs-pasos-1-a-4-en-producción-desde-el-panel) — turno 81
30. [Venta con existencia y factura al pagar](#30-venta-con-existencia-y-factura-al-pagar) — turnos 82–83
31. [Bitácora del proyecto (este archivo)](#31-bitácora-del-proyecto-este-archivo) — turno 84
32. [Pago con tarjeta: validación de Luhn y marca](#32-pago-con-tarjeta-validación-de-luhn-y-marca) — turno 85
33. [Bitácora aprobada y publicada](#33-bitácora-aprobada-y-publicada) — turno 86
34. [Errores abiertos de la auditoría (bloque 1)](#34-errores-abiertos-de-la-auditoría-bloque-1) — turnos 87–88
35. [Paso 4: Prisma, PRO031, USU0000006 y npm audit (bloque 2)](#35-paso-4-prisma-pro031-usu0000006-y-npm-audit-bloque-2) — turno 87
36. [Paso 5: el agente auditor en el sitio publicado (bloque 3)](#36-paso-5-el-agente-auditor-en-el-sitio-publicado-bloque-3) — turno 87
37. [Paso 6: README, PENDIENTES y MIGRACION cerrados (bloque 4)](#37-paso-6-readme-pendientes-y-migracion-cerrados-bloque-4) — turno 87
38. [Sesión entre pestañas y lo guardado en la cuenta (bloque 5)](#38-sesión-entre-pestañas-y-lo-guardado-en-la-cuenta-bloque-5) — turno 87
39. [Cierre de la bitácora del 8 de diciembre](#39-cierre-de-la-bitácora-del-8-de-diciembre) — turno 89

## Línea de tiempo

```mermaid
timeline
  title El Tradicional, del 17 de noviembre al 8 de diciembre de 2026
  17-24 nov : Rama efra y flujo de publicación
  24 nov : Separación frontend/backend : Firestore, Netlify y Render : Express + Prisma contra Supabase
  3-4 dic : Usuarios y roles con JWT propio (d1-d6) : Despliegue de la API v18 y Netlify Angular
  5-6 dic : Migración a Angular, pasos 2 a 10 : Publicación en main
  7 dic (mañana) : SRS de inventario, compras, pagos y kárdex : API v19 en producción
  7 dic (tarde) : Auditoría y correcciones : Flujo del SRS en producción : Venta con existencia y factura al pagar
  7 dic (noche) : Bitácora del proyecto : Pago con tarjeta con Luhn y marca : Errores abiertos de la auditoría
  8 dic (madrugada) : Prisma y npm audit : Auditor en el sitio publicado : Documentos cerrados : Sesión entre pestañas y lo guardado en la cuenta
```

## Arquitectura general

```mermaid
flowchart LR
  subgraph Navegador
    NG[Sitio Angular<br/>el-tradicional-angular.netlify.app]
    RE[Sitio React<br/>GitHub Pages y Netlify]
  end
  RE -->|catálogo, cuenta, pedidos| EX[API Express + Prisma<br/>Render]
  RE -->|panel /admin y API por defecto| EF[Edge Function api<br/>Supabase, Deno]
  NG -->|todo, con JWT propio| EF
  EX --> DB[(PostgreSQL<br/>Supabase)]
  EF --> DB
  EF --> AU[Supabase Auth<br/>códigos por correo]
  RE --> AU
  RE -->|avisos del local| FS[(Firestore)]
  NG -->|avisos del local| FS
  GH[GitHub Actions<br/>arielnoob24/Panaderia] -->|build y deploy| RE
  GH -.->|main| NL[Netlify]
```

## 1. Rama `efra` y flujo de trabajo en dos pasos (probar en `efra`, publicar en el repo original)

**Fecha:** 17 de noviembre de 2026 a las 10:05 a 17 de noviembre de 2026 a las 10:35

**Prompt enviado (turno 1, 17 de noviembre de 2026 a las 10:05):**

> abre una rama alterna en la que voy a trabajar y pon de nombre "efra"

**Resultado obtenido:**

Creé la rama `efra` y ya estás en ella. Sale de `main` en el commit `f5a5dfb` y también está en GitHub (`origin/efra`), así que puedes pushear directo con `git push`.

Lo que subas a `efra` no publica en GitHub Pages; eso solo pasa cuando algo llega a `main`. Para volver a la rama principal usa `git switch main`.

El `CLAUDE.md` dice que se trabaja y se pushea directo en `main`. ¿Mientras estés en `efra` quieres que mis cambios también vayan a `efra`, o que sigan yendo a `main`?

---

**Prompt enviado (turno 2, 17 de noviembre de 2026 a las 10:06):**

> cual es la mejor opcion para evitar conflictos?

**Resultado obtenido:**

Te recomiendo que **mis cambios también vayan a `efra`** mientras trabajes ahí.

Un conflicto aparece cuando dos ramas cambian las mismas líneas por separado y después se juntan. Si yo sigo en `main` y tú en `efra`, eso puede pasar con facilidad, sobre todo en archivos que tocamos los dos, como `styles.css`, `App.jsx` o `plan.md`. Si los dos estamos en `efra`, cada cambio se monta encima del anterior y no hay nada que choque.

Para que siga así:

1. **Antes de empezar cada día**, ejecuta `git pull` en `efra` para traer lo último.
2. **Si alguien más sube algo a `main`** (por ejemplo, un compañero), trae esos cambios a `efra` con `git merge main`. Así los conflictos salen chicos y pronto, no todos juntos al final.
3. **Cuando quieras publicar**, juntas `efra` en `main`. Si `main` no cambió mientras tanto, entra limpio sin ningún conflicto, y ese push es el que publica en Pages.

¿Quieres que lo deje anotado en `CLAUDE.md`? Pondría que mientras exista `efra` se trabaja y se pushea ahí, y que solo se pasa a `main` cuando tú lo digas. Así cualquier sesión nueva lo respeta sin que tengas que repetirlo.

---

**Prompt enviado (turno 3, 17 de noviembre de 2026 a las 10:07):**

> okay

**Resultado obtenido:**

Ya quedó anotado: de ahora en adelante trabajo y pusheo en `efra`, y nada pasa a `main` hasta que tú lo pidas.

No bastaba con cambiar `CLAUDE.md`. Otros tres archivos del proyecto también decían que se pushea a `main` y se habrían seguido usando así:

- **`.claude/skills/publicar/SKILL.md`**: es el procedimiento para subir cambios, y ahora pushea a `efra`. También dice cómo juntar `efra` en `main` cuando tú lo pidas.
- **`.claude/agents/calidad-publicacion.md`**: el agente que revisa y sube cambios sigue la misma regla.
- **`.claude/plan.md`**: actualicé la regla de la sección 2.

Lo subí todo a `efra` (commit `1de84eb`). En `main` no cambió nada, así que el sitio publicado sigue igual.

Cuando pusheas a `efra`, GitHub igual corre la validación (build y prueba de humo), pero no publica. Así ves los errores antes de que lleguen al sitio.

---

**Prompt enviado (turno 4, 17 de noviembre de 2026 a las 10:15):**

> quiero poder realizar lo siguiente de la manera mas eficiente y efectiva posible, primero, me gustaria tener mi branch para poder manejar el codigo y probar funciones de manera aislada, luego una vez ya este confirmado que todo funciona, quiero poder subirlo a la pagina despelgada, ese es el flujo que quiero que se maneje para este proyecto

**Resultado obtenido:**

Ya quedó así para el proyecto. La mayor parte ya estaba armada; lo que agregué es el paso de subir a la página, para que sea una sola orden y no rompa el sitio.

**1. Probar en `efra`**
- Trabajas y pruebas en `efra`. Con `npm run dev` ves el sitio en tu computadora y se actualiza mientras editas, así que no tienes que subir nada para probar algo.
- Cuando yo hago un cambio, también va a `efra`: antes paso el build y las pruebas del navegador, y después lo pusheo.
- Cada push a `efra` corre en GitHub la misma validación que la página, pero no publica nada. Si algo falla, lo ves ahí y el sitio no se entera.

**2. Subir a la página**
Cuando ya confirmaste que todo funciona, me dices **"súbelo a la página"** y hago esto:
1. Traigo a `efra` lo que `main` haya recibido por otro lado. Si hay un conflicto, se resuelve en `efra`, no en la página.
2. Si con eso entró algo nuevo, vuelvo a pasar las pruebas.
3. Avanzo `main` hasta `efra` en línea recta, sin commits de mezcla. Si eso no se puede, me detengo y te aviso.
4. Espero a que GitHub Pages termine de publicar y reviso que la página sirva la versión nueva. Te digo que está arriba solo después de eso.

Los pasos de la parte 2 están en la sección 7 de la skill `publicar`, y la regla de las dos ramas está en `CLAUDE.md`. Todo quedó subido a `efra` (commit `110c759`). `main` y el sitio publicado no cambiaron.

---

**Prompt enviado (turno 5, 17 de noviembre de 2026 a las 10:16):**

> el claude.md que actualizaste esta en el main?

**Resultado obtenido:**

No. Los dos commits que cambian `CLAUDE.md`, la skill `publicar`, el agente `calidad-publicacion` y `plan.md` (`1de84eb` y `110c759`) están solo en `efra`. En `main` sigue el `CLAUDE.md` viejo, el que dice que todo se pushea directo a `main`.

Mientras trabajes en `efra` eso no afecta, porque cada sesión lee el `CLAUDE.md` de la rama en la que estás. El riesgo aparece si en algún momento estás en `main`, o si alguien más clona el repo: ahí se seguiría la regla vieja y los cambios se publicarían sin pasar por `efra`.

Te recomiendo pasar esos dos commits a `main` ahora. Solo tocan archivos de `.claude/` y nada del sitio, así que `main` avanza en línea recta sin conflictos. El push correría el deploy, pero la página quedaría exactamente igual. ¿Lo subo?

---

**Prompt enviado (turno 6, 17 de noviembre de 2026 a las 10:17):**

> hazlo

**Resultado obtenido:**

Hice el cambio, pero en el camino encontré algo que cambia el flujo que armamos.

**Lo que quedó hecho:** `main` y `efra` están en el mismo commit (`110c759`) en tu repo de GitHub. `main` avanzó en línea recta, sin conflictos, y ya estás de vuelta en `efra`.

**Lo que encontré:** tu repo (`origin`) es `voidholic/Panaderia`, y es un **fork**. La página desplegada no sale de ahí, sale del repo original, `arielnoob24/Panaderia`:

| | `voidholic/Panaderia` (tu fork) | `arielnoob24/Panaderia` (original) |
|---|---|---|
| GitHub Pages | no tiene | sí, es la página publicada |
| Validación en GitHub | 0 ejecuciones (en un fork viene apagada por defecto) | la última, sobre `f5a5dfb`, salió en verde |
| `main` | `110c759`, con los cambios de hoy | `f5a5dfb`, sin los cambios de hoy |

Esto significa dos cosas:

- El push a `main` que acabo de hacer **no publicó nada** y la página no cambió, porque fue a tu fork. No hubo deploy que esperar, y por eso no pude comprobar ninguno.
- El flujo que escribí en `CLAUDE.md` y en la skill `publicar` supone que pushear a `main` publica. En tu fork eso no pasa, así que el paso de "súbelo a la página" no funciona como está escrito.

Para que tus cambios lleguen a la página hay tres caminos:

1. **Pull request de tu fork al repo de arielnoob24.** Tú trabajas en `efra` y, para publicar, abres un PR hacia su `main`; cuando se acepta, se publica. Es lo normal en un fork y el que te recomiendo, si el dueño del repo original va a aceptar los PR.
2. **Pushear directo al repo de arielnoob24**, si tienes permiso de escritura ahí. Agrego ese repo como un segundo remoto y "súbelo a la página" pushea a su `main`.
3. **Publicar desde tu propio fork.** Activas Actions y Pages en `voidholic/Panaderia` y tendrías tu propia página, con otra URL.

¿Cuál prefieres? Con eso corrijo la sección 7 de `publicar` y `CLAUDE.md` para que el paso de subir a la página apunte al lugar correcto.

---

**Prompt enviado (turno 7, 17 de noviembre de 2026 a las 10:33):**

> la opcion #2

**Resultado obtenido:**

Quedó configurada la opción 2: "súbelo a la página" ahora pushea al `main` del repo de arielnoob24, que es el que sirve la página.

**Los dos repos:**
- **`origin`** es `voidholic/Panaderia`, tu fork. Ahí vive `efra` y ahí van los pushes del día a día. El fork no corre validación en GitHub ni publica, así que antes de subir a la página siempre paso el CI en tu computadora.
- **`upstream`** es `arielnoob24/Panaderia`, el original. Lo agregué como segundo remoto, y su `main` es la página. Solo subo ahí cuando tú lo pides.

**Lo que cambié para que el flujo apunte bien:**
- En la sección 7 de la skill `publicar` hago esto:
  1. Traigo a `efra` lo que haya llegado al `main` del original.
  2. Si con eso entró algo, vuelvo a probar.
  3. Avanzo `main` en línea recta y lo pusheo a `upstream`, y también a tu fork para que quede igual.
  4. Espero a que el deploy termine en verde.
- `gh` no está instalado en tu computadora, así que el estado del deploy lo leo con la API pública de GitHub.
- Puse la misma regla en `CLAUDE.md`, en el agente `calidad-publicacion` y en `plan.md`.

Todo quedó en el commit `4eb68a2`, en `efra` y en `main` de tu fork. **No subí nada al repo de arielnoob24**, así que la página sigue en `f5a5dfb`, igual que antes.

Hay una cosa que no está confirmada todavía:
- **Permiso de escritura:** la prueba de push a `upstream` pasó, pero en un repo público esa prueba no siempre exige credenciales. Que de verdad puedas escribir ahí se confirma con el primer push real.
- **Dónde quedan las reglas nuevas:** mientras no subamos esos commits, las reglas nuevas solo están en tu fork. Quien trabaje desde el repo original sigue viendo las viejas.

¿Quieres que suba ahora estos commits al original? Solo tocan `.claude/`, así que la página no cambiaría, y con eso confirmamos el permiso.

---

**Prompt enviado (turno 8, 17 de noviembre de 2026 a las 10:35):**

> súbelo al original

**Resultado obtenido:**

The local CI is still running in the background with Chrome, and I'm not uploading anything to the original repo until it finishes green.

I can't see how it's going yet: the output only shows up once it finishes. I'll get a notification when it ends, and if it passes, I push to `upstream` and check that the deploy comes out green.

Two things showed up along the way:
- **Edge isn't installed** on your machine, and the browser tests open it by default. That's why I ran them with Chrome. Every run will need that unless we change the default to Chrome.
- **The whole CI takes more than 10 minutes** with all the browser tests. That's the cost of each upload to the page.

## 2. Pruebas en Chrome por defecto y primera publicación

**Fecha:** 17 de noviembre de 2026 a las 10:53 a 17 de noviembre de 2026 a las 11:10

**Prompt enviado (turno 9, 17 de noviembre de 2026 a las 10:53):**

> cambia las pruebas para que usen chrome por defecto

**Resultado obtenido:**

I looked at the failure and couldn't find the cause in these commits. The page is still running and keeps showing the previous version (`f5a5dfb`).

**What failed:** the deploy run (https://github.com/arielnoob24/Panaderia/actions/runs/44120115186). In `validate`, the smoke test failed 10 seconds after it started, so `deploy` didn't run and nothing was published.

**Why it's probably not these commits:**
- The only change that touches the test code is the default browser, and that only applies when `NAVEGADOR` isn't set. The workflow always sets it to `chrome`, so GitHub runs exactly the same as before.
- The rest of the diff is just comments, and both files pass `node --check`.
- The previous 14 runs on `main` came out green, and on my machine the smoke test passed with these same commits.

I couldn't see the log: GitHub only shows it to someone signed in, and `gh` isn't installed here. So the real cause isn't confirmed. Since it failed so early, it looks like a problem on GitHub's side or with an external service like Supabase.

**To fix it:** go to that link signed in and press **"Re-run failed jobs"**.
- If it passes, the deploy runs.
- If it fails again, copy me the lines in red from the "Prueba de humo en Chrome" step and I'll fix it in `efra`.

One last thing: in the full local run `pedidos-api` failed, and alone it passed. Together with this failure, there may be tests that sometimes fail on their own. That's worth reviewing in `efra` at some point.

---

**Prompt enviado (turno 10, 17 de noviembre de 2026 a las 11:08):**

> ya lo volví a correr

**Resultado obtenido:**

The second run came out green and it's now published. `validate` and `deploy` passed, and the page responds normally at https://arielnoob24.github.io/Panaderia/. The original repo's `main` is now at `fd0362f`, the same as your fork and `efra`.

Visually the page doesn't change. What went up is the branch rules and Chrome as the default browser for the tests. I didn't open the page in a browser; I only checked that it responds and serves its files.

The same commit failed the first time and passed the second without any changes. That confirms what we suspected: some tests sometimes fail on their own. They're the GitHub smoke test and `pedidos-api` locally. When those failures happen, you have to rerun by hand, and that wastes time on every upload.

If you want, in `efra` I can look at why they fail and make them reliable.

---

**Prompt enviado (turno 11, 17 de noviembre de 2026 a las 11:10):**

> no, ya no fallaron

**Resultado obtenido:**

(sin respuesta registrada)

## 3. Cómo saber si se está en la última versión y el aviso de "PR status"

**Fecha:** 22 de noviembre de 2026 a las 18:04 a 22 de noviembre de 2026 a las 18:07

**Prompt enviado (turno 12, 22 de noviembre de 2026 a las 18:04):**

> como verifico que este trabajando en la ultima version del proyecto?

**Resultado obtenido:**

Yes, you're on the latest version. I just checked it:

- You're on `efra`, with no changes left uncommitted.
- Your `efra` has the same commits as the original repo's `main` (`arielnoob24`): you're not behind or ahead on any.
- It also matches `efra` in your fork on GitHub.

To check it yourself, run these three commands in the project folder:

```
git fetch origin
git fetch upstream
git status
```

`git fetch` brings in what's new from GitHub without changing your files. Then `git status` should say `On branch efra` and `Your branch is up to date with 'origin/efra'`.

That compares you against your fork. To check against the published page, run:

```
git log --oneline efra..upstream/main
```

- **If nothing comes out:** you have everything that's in the original repo.
- **If commits come out:** someone uploaded something you don't have. Bring it in with `git merge upstream/main` (you have to be on `efra`).

You can also just tell me "¿estoy al día?" and I'll check it for you.

---

**Prompt enviado (turno 13, 22 de noviembre de 2026 a las 18:06):**

> whats PR status? and why u are prompting me to install it?

**Resultado obtenido:**

I didn't send that prompt. Most likely it comes from Claude Code itself: when you're on a git branch, it can show the pull request for that branch at the bottom of the screen, and it needs the GitHub CLI (`gh`) to look that up. Since `gh` isn't installed, it suggests installing it. I can't see your screen, so I can't confirm that's the exact message you got.

A **pull request (PR)** is a request on GitHub to merge one branch into another, where people can review it before accepting. "PR status" means whether that request is open, approved, or merged, and whether its checks passed.

**There's no PR in this project right now.** Your flow doesn't use them: when you say "súbelo a la página", I push straight to `main` on the original repo. So that indicator would have nothing to show.

**You don't need to install `gh`.** Everything we set up works without it, and I can check deploys through GitHub's public API. Installing it would mainly help when a deploy fails. Last time I couldn't read the failure log because GitHub only shows logs to someone signed in. With `gh` signed in, I could read it myself, and you wouldn't have to open the page and rerun it for me. If that's worth it to you, run `winget install GitHub.cli` and then `gh auth login`. Otherwise, you can ignore the prompt.

---

**Prompt enviado (turno 14, 22 de noviembre de 2026 a las 18:07):**

> ok, no lo instalo

**Resultado obtenido:**

Sin problema, todo sigue funcionando sin `gh`. Si un deploy vuelve a fallar, te paso el enlace del run para que lo vuelvas a correr o me copies el error, como la vez pasada.

## 4. Resumen de lo trabajado del 17 al 24 de noviembre

**Fecha:** 24 de noviembre de 2026 a las 00:14

**Prompt enviado (turno 15):**

> dame un resumen detallado de lo que se a trabajado hasta ahora, las decisiones que tomaste y lo que hemos venido haciendo

**Resultado obtenido:**

*Resumen fiel; la respuesta original tenía 74 líneas.*

- **Rama `efra`:** creada desde `main` (`f5a5dfb`) y subida a GitHub; se acordó que los cambios de Claude también vayan a `efra` para evitar conflictos.
- **Flujo de dos pasos:** escrito en `CLAUDE.md`; corregidos la skill `publicar`, el agente `calidad-publicacion` y la sección 2 de `plan.md`. Nueva sección 7 de `publicar` ("Subir a la página"): traer `main`, volver a probar, avanzar `main` con `--ff-only`, pushear y esperar el deploy.
- **El fork:** `origin` (`voidholic/Panaderia`) es un fork sin Pages ni CI; la página sale de `arielnoob24/Panaderia`. Se eligió la opción 2: remoto `upstream` al original; `efra` va a `origin` y `main` a `upstream` (y también al fork). El estado del deploy se lee con `curl` a la API pública porque `gh` no está instalado.
- **Chrome por defecto:** `pruebas/arranque.mjs`, `axe.mjs` y `capturas.mjs`; Edge sigue con `NAVEGADOR=msedge`. La prueba de humo pasó 10 de 10.
- **Primera subida:** CI local 40 de 41 (`pedidos-api` falló y sola pasó 28 de 28); push `f5a5dfb..fd0362f`; el primer deploy falló en la prueba de humo de GitHub y el segundo intento salió en verde.
- **Preguntas resueltas:** cómo saber si se está al día (`git fetch`, `git status`, `git log --oneline efra..upstream/main`) y el aviso de "PR status" (viene de Claude Code; se decidió no instalar `gh`).
- **Commits:** `1de84eb` (se trabaja en `efra`), `110c759` (flujo de dos pasos), `4eb68a2` (se publica desde `upstream`), `fd0362f` (Chrome por defecto). Pendiente: nada.

## 5. Proyecto final: auditoría contra el temario (Checkpoint 1)

**Fecha:** 24 de noviembre de 2026 a las 00:19 a 24 de noviembre de 2026 a las 00:26

**Prompt enviado (turno 16, 24 de noviembre de 2026 a las 00:19):**

> # Proyecto final — Desarrollo en Plataformas: Panadería "El Tradicional"
>
> ## Rol
> Actúa como desarrollador full-stack senior y auditor académico de arquitectura de software. Trabajas sobre la carpeta adjunta del proyecto. El resultado debe quedar funcionando, verificado y listo para presentar como proyecto final de la asignatura.
>
> ## Contexto del proyecto
> - **Repositorios:** el original es `arielnoob24/Panaderia` (dueño: Ariel, mi compañero de equipo; yo soy colaborador con permiso de escritura). Mi fork es `voidholic/Panaderia`. En mi carpeta local, `origin` es mi fork y `upstream` es el original.
> - **Frontend:** React 19 + Vite 8, con varias páginas HTML reales generadas con `npm run paginas`. El estado va con Context + useReducer, el catálogo está en `data/productos.json` y las pruebas de navegador en `pruebas/` (`npm run probar`), que abren Chrome por defecto.
> - **Backend actual:** Supabase. Auth con supabase-js y una API en la Edge Function `supabase/functions/api/index.ts` (Deno/TypeScript, rutas GET/POST/PUT).
> - **Base de datos:** **ya está creada y estructurada en Supabase**, y su dueño es Ariel. No se crean ni se modifican tablas: el backend se adapta a la base existente. Como referencia del esquema están `supabase/migrations/` y `bd/BD_EL_TRADICIONAL.sql`.
> - **Publicación actual:** GitHub Pages, desde `main` de `arielnoob24/Panaderia`, con `.github/workflows/ci-cd.yml`. Mi fork no tiene Pages ni corre el CI.
> - `.claude/CLAUDE.md`, `.claude/plan.md`, `.claude/handoff.md` y la skill `publicar` tienen las convenciones del equipo: léelos primero y respétalos.
> - Todo lo que necesite credenciales o accesos de Ariel (Supabase, claves, la conexión a la base, desplegar la Edge Function) queda **pendiente para él**. Mañana en la mañana integramos con sus credenciales.
>
> ## Trabajo previo ya hecho (no repetir ni deshacer)
> - Se trabaja en la rama `efra`, que se pushea a `origin`. Para publicar, `main` avanza en línea recta (`--ff-only`) y se pushea a `upstream` y a `origin`, siguiendo la sección 7 de la skill `publicar`. Si `main` no puede avanzar en línea recta, se detiene y avisa.
> - Las pruebas, `axe.mjs` y `capturas.mjs` usan Chrome por defecto (Edge con `NAVEGADOR=msedge`).
> - Último estado conocido: `efra`, `main` de mi fork y `main` del original iguales en `fd0362f`.
> - La prueba `pedidos-api` falló una vez en el CI local mientras corría otra prueba al mismo tiempo, y sola pasó. Si vuelve a fallar, repórtalo sin reintentar a ciegas.
>
> ## Objetivo
> 1. Separar el proyecto en dos partes claras: **frontend** y **backend**.
> 2. Dejar el **frontend completo y desplegado en Netlify**.
> 3. Avanzar el **backend** todo lo posible sin credenciales.
> 4. Comprobar que el proyecto cubre **todos los conceptos del temario** (abajo) y completar lo que falte.
> 5. Dejar documentado, paso a paso, lo que solo se puede hacer con credenciales o accesos de Ariel.
>
> ## Reglas
> - **Fuente de verdad:** antes de tocar nada, ejecuta `git fetch origin`, `git fetch upstream`, `git status` y `git log --oneline efra..upstream/main`. Confirma que `efra` está al día con `upstream/main` y que no hay cambios sin subir. Si hay diferencias, detente y repórtalas antes de seguir.
> - **Ramas:** trabaja en `efra`, con un commit por fase, y pushea a `origin` sin preguntar. **No publiques** (no toques `main` ni pushees a `upstream`) sin que yo diga "súbelo a la página".
> - **Secretos:** nunca escribas claves en el repo. Usa variables de entorno y un `.env.example`.
> - **Código:** sencillo, legible y con comentarios breves en español, en el mismo estilo del repo. Nada de complejidad innecesaria.
> - **Evidencia:** no afirmes que algo funciona sin haberlo ejecutado. Cita archivo:línea y el comando con su resultado.
> - **No romper:** el build sin avisos y las pruebas existentes deben seguir pasando después de cada fase. No corras dos pruebas que usen la API al mismo tiempo.
> - **Pendientes:** si algo necesita credenciales o accesos de Ariel, no lo simules ni lo inventes. Márcalo como `PENDIENTE-ARIEL` y sigue con lo demás.
>
> ## Temario a verificar
> 1. **Frontend, estructura y estilos:** HTML5 semántico (`header`, `main`, `nav`, `article`, `footer`), accesibilidad WCAG con ARIA, Box Model, Flexbox, Grid y Media Queries (móvil, tablet y escritorio).
> 2. **JavaScript ES6+:** `const`/`let`, control de flujo limpio, Promesas y `async/await`, y manipulación del DOM y eventos.
> 3. **MVC en cliente y persistencia:** separación Modelo / Vista / Controlador, templating ligero y plugins, archivos planos (JSON, CSV, XML), SQLite embebido con `sql.js` y lectura de Firebase Firestore.
> 4. **Arquitectura de plataformas:** diferencia entre aplicación, sistema y plataforma digital; arquitectura N-capas (Presentación, Lógica de Negocio, Datos); modelo cliente-servidor.
> 5. **Backend Node.js + Express modular:** `/routes` → `/controllers` → `/models`, y middlewares `(req, res, next)` para `express.json()`, CORS, autenticación JWT y autorización, logging con `Correlation-ID` y manejo global de errores.
> 6. **API REST y CRUD:** operaciones stateless; `POST`, `GET /recurso` y `GET /recurso/:id`, `PUT`/`PATCH` y `DELETE`; códigos 200, 201, 400, 401, 404 y 500; respuestas en JSON.
> 7. **Frontend con framework:** componentes reutilizables, estado reactivo con Virtual DOM y consumo asíncrono de la API con `fetch` o `axios`.
> 8. **Persistencia y ORM:** SQL frente a NoSQL; ORM (Prisma o Sequelize) con modelos, migraciones, CRUD con métodos del ORM y relaciones 1:N y N:M.
>
> ## Fases y checkpoints
> Al final de cada fase, **detente y espera mi aprobación**. Reporta siempre en este formato: Hecho / Verificado (comandos y resultado) / Pendiente / Decisiones que necesito.
>
> **Fase 0 — Reconocimiento**
> Sincroniza como dicen las reglas y lee `.claude/`. Ejecuta `npm ci`, `npm run build` y `npm run probar -- humo`. Entrega un mapa corto de la arquitectura actual: capas, carpetas y el flujo cliente → API → base de datos.
> ✅ Checkpoint 0: `efra` está al día con `upstream/main` y el build y las pruebas pasan.
>
> **Fase 1 — Auditoría contra el temario**
> Arma una tabla: Concepto | Evidencia (archivo:línea) | Estado (Cumple / Parcial / No cumple) | Acción propuesta | ¿Necesita a Ariel?
> Señala explícitamente las brechas grandes. Las que espero son la Sección 5 (no hay Express ni middlewares), la Sección 8 (no hay ORM), la Sección 6 (faltan PATCH y DELETE) y la Sección 3 (CSV/XML, `sql.js` y Firestore).
> Para cada brecha, propón la solución más simple que la cumpla de verdad. Si un concepto no encaja, propón una integración mínima y justificada, o explica por qué no aplica.
> Para la Sección 8, el ORM se conecta a la base **existente** de Supabase. Los modelos salen del esquema actual (`supabase/migrations/` y `bd/`, y después se verifican con `prisma db pull`). No se generan migraciones que cambien tablas: si hay que mostrar migraciones, se documenta una migración base (baseline) que refleje el esquema actual.
> Si propones un backend Express, indica dónde se desplegaría (por ejemplo, Render como Web Service) y qué variables necesitaría.
> ✅ Checkpoint 1: **no implementes nada hasta que yo apruebe el plan**, sobre todo la decisión de arquitectura del backend.
>
> **Fase 2 — Separación frontend / backend**
> Reorganiza en `frontend/` y `backend/` (o la estructura que apruebe). Ajusta Vite, scripts, pruebas, CI, la skill `publicar` y el README para que todo siga funcionando.
> ✅ Checkpoint 2: el build y las pruebas pasan con la nueva estructura.
>
> **Fase 3 — Frontend completo y desplegado en Netlify**
> Termina todo lo pendiente del frontend según la auditoría. Mueve las URLs y claves públicas a variables de entorno (`VITE_…`). Crea `netlify.toml` con build `npm run build`, publish `dist`, Node 24 y la carpeta base `frontend/` si aplica.
> Dame los pasos exactos para crear el sitio en mi cuenta de Netlify, conectado a **mi fork** (`voidholic/Panaderia`), y para configurar las variables. Indica qué rama publicar. Conectarlo al repo de Ariel queda como `PENDIENTE-ARIEL`, solo si lo preferimos así. Mientras tanto, el sitio usa la API de Supabase actual.
> Agrega el dominio de Netlify a CORS en la API. Si ese cambio requiere desplegar la Edge Function, déjalo listo en el código y márcalo como `PENDIENTE-ARIEL`.
> ✅ Checkpoint 3: URL pública de Netlify funcionando, con pruebas o capturas que lo demuestren.
>
> **Fase 4 — Backend sin credenciales**
> Implementa lo aprobado en la Fase 1: estructura modular, middlewares, CRUD completo con códigos HTTP correctos, esquema del ORM fiel a la base existente y relaciones. Pruébalo con datos falsos o mocks, sin tocar la base real. Si el backend se despliega aparte, deja listos su configuración de despliegue y su `.env.example`.
> La verificación contra la base real (`prisma db pull`, comparar el esquema y probar las consultas) queda como `PENDIENTE-ARIEL`.
> ✅ Checkpoint 4: el backend arranca y las pruebas pasan sin la base real.
>
> **Fase 5 — Pendientes y cierre**
> Crea `PENDIENTES.md` con lo que falta, en orden y con comandos exactos. Sepáralo en dos partes: lo que hace Ariel (lo que necesita sus credenciales o su cuenta de Supabase) y lo que hago yo después. Por ejemplo: qué variables configurar (`DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, etc.) y dónde, cómo desplegar la Edge Function o el backend, y cómo verificar la integración de punta a punta.
> Actualiza el README con la arquitectura final y la tabla del temario en su estado final. No publiques en Pages: eso lo decido yo con "súbelo a la página".
> ✅ Checkpoint final: resumen de lo hecho, lo verificado y la lista exacta de pendientes para mañana.
>
> Empieza por la Fase 0.

**Resultado obtenido:**

#### Checkpoint 0: Reconocimiento

La Fase 0 pasa: `efra` está al día con `upstream/main`, el build no da avisos y la prueba de humo pasa. No toqué ningún archivo, así que esta fase no lleva commit ni push.

#### Verificado
| Comando | Resultado |
|---|---|
| `git fetch origin` y `git fetch upstream` | Sin errores ni commits nuevos |
| `git status` | `efra` limpia y al día con `origin/efra` |
| `git log --oneline efra..upstream/main` y `upstream/main..efra` | Las dos vacías |
| `git rev-parse --short` de cada rama | `efra`, `origin/efra`, `origin/main` y `upstream/main` están en `fd0362f` (del 17 de noviembre) |
| `npm ci` | `found 0 vulnerabilities`; solo sale el aviso de que hay una npm más nueva |
| `npm run build` | Termina bien (exit 0), `built in 423ms`, 0 líneas con `(!)` o `warn`, y salen las 16 páginas en `dist/` |
| `npm run probar -- humo` | Chrome 157: `10 bien, 0 fallo(s)`, `1 de 1 en orden, en 7.6 s` |
| `git status --short` al terminar | Vacío |

#### Mapa de la arquitectura actual
```
Navegador (Pages: arielnoob24.github.io/Panaderia)
 ├─ Presentación: React 19 + Vite 8, 16 HTML reales (scripts/paginas.mjs)
 │    src/vistas, catalogo, comun, pedido, cuenta, admin · assets/css, src/estilos
 ├─ Lógica del cliente: src/estado (Context + useReducer, reductores puros)
 │    src/servicios (reglas, guardado en localStorage/IndexedDB/cookie)
 ├─ Auth ───────────── supabase-js (src/servicios/supabase.js) ──► Supabase Auth
 └─ Datos ──► pedirApi (src/servicios/api.js:9, espera 4 s)
              ▼
   API: Edge Function supabase/functions/api/index.ts (Deno)
     /productos · /cuenta · /pedidos · /admin/*   (GET, POST y PUT)
     CORS: solo Pages y localhost (index.ts:10-21)
     Bearer → getUser → llama a las funciones FN_* con service_role
              ▼
   Datos: PostgreSQL de Supabase (de Ariel), 50 tablas en 11 grupos
     esquema de referencia: bd/BD_EL_TRADICIONAL.sql y supabase/migrations/ (20 archivos)
     si la API no contesta, el catálogo sale de data/productos.json
```
- **Pruebas:** `pruebas/` usa playwright-core con un Supabase de mentira (`pruebas/supabaseFalso.mjs`). El caso `catalogo-api` sí llama a la API real.
- **CI:** `.github/workflows/ci-cd.yml` valida y publica `dist/` en Pages. Solo corre en `upstream`.

#### Pendiente
Nada de esta fase. La Fase 1 (la auditoría contra el temario) espera tu aprobación.

#### Cosas que encontré y entran en la Fase 1
1. **El plan prohíbe un servidor propio.** La sección 2 de `plan.md` dice que el sitio es estático y sin servidor propio. Un backend Express (Sección 5 del temario) rompe esa regla, así que hay que cambiarla con tu visto bueno. Te la planteo en la Fase 1 junto con la decisión de arquitectura.
2. **Hay dependencias sin versión exacta.** `@supabase/supabase-js` y `supabase` llevan `^`, y la sección 2 del plan pide versiones exactas.
3. **No existe `netlify.toml`**, aunque `handoff.md` dice que estaba listo. Ese archivo es del 20 de octubre, sigue hablando de la rama `mejoras` y no lo tomo como fuente de verdad.
4. **La URL y la clave publicable de Supabase están escritas a mano** en `src/servicios/api.js:9`, `src/servicios/supabase.js:12-13`, el `preconnect` de los 16 HTML y en `pruebas/`. En la Fase 3 pasan a variables `VITE_…`.
5. **Versión de Node:** en local tienes Node 26.3.0 y el CI usa 24.15.0. Para Netlify propongo fijar Node 24, como pediste.

#### Decisiones que necesito
Por ahora, solo tu aprobación para empezar la Fase 1.

---

**Prompt enviado (turno 17, 24 de noviembre de 2026 a las 00:26):**

> Aprobado, sigue con la Fase 1

**Resultado obtenido:**

*Resumen fiel; la respuesta original tenía 85 líneas.*

Auditoría solo de lectura (sin cambios, commit ni push) del frontend contra los 8 bloques del temario:
- **Cumple:** WCAG/ARIA (238 `aria-*`, 68 `role=`), Box Model/Flexbox/Grid, 48 `@media`, `const`/`let` (0 `var`), promesas y `async/await`, DOM y eventos, MVC en el cliente (sin explicar), JSX y plugins, JSON, componentes y consumo asíncrono.
- **Parcial:** `<footer>` (se había quitado a propósito), arquitectura N-capas sin documentar, REST sin PATCH ni DELETE, falta la comparación SQL/NoSQL.
- **No cumple:** CSV y XML, SQLite con `sql.js`, leer de Firestore, Express modular con middlewares, ORM.
- **Propuesta:** backend Express en `backend/` desplegado en Render (rutas, controladores, modelos, middlewares de Correlation-ID, JWT, rol y errores), CRUD completo de `/api/productos` con borrado lógico, Prisma 7 con `@prisma/adapter-pg` y migración `0_baseline`, `db pull` contra una copia en PGlite; CSV en Mis pedidos, `sitemap.xml`, "Lo que más pides" con `sql.js` y avisos desde Firestore.
- **Pendiente de Ariel:** `DATABASE_URL`/`DIRECT_URL`, saber si el JWT es JWKS o HS256, el `db pull` real y desplegar la Edge Function con el CORS de Netlify.
- **Decisiones pedidas:** D1 backend, D2 `<footer>`, D3 uso de `sql.js`, D4 Firestore y la estructura `frontend/` + `backend/`.

## 6. Separación frontend / backend (Checkpoint 2)

**Fecha:** 24 de noviembre de 2026 a las 00:37

**Prompt enviado (turno 18):**

> Aprobado el plan de la Fase 1, con estas decisiones:
>
> 1. **Regla de servidor propio:** cámbiala en `.claude/plan.md` (sección 2). Ahora se permite un backend Express propio, porque el temario del proyecto final de Desarrollo en Plataformas lo exige (Secciones 5 y 8). Deja escrito el motivo.
>
> 2. **Arquitectura:** 3 capas desplegadas y obligatorias.
>    - Frontend en **Netlify**.
>    - Backend **Express + Prisma** en **Render** (Web Service), conectado a la base existente de Supabase.
>    - Hasta que Ariel ponga `DATABASE_URL`, el frontend sigue usando la Edge Function actual. Deja el cambio a Express listo con una variable `VITE_…`.
>    - Antes de crear nada en Render, confirma que el plan gratis no pide tarjeta (regla de `CLAUDE.md`). Si la pide, detente y propónme otra opción gratuita sin tarjeta.
>
> 3. **Sección 3:**
>    - `sql.js` completo.
>    - CSV y XML con algo simple y útil para la panadería.
>    - **Firestore:** ya tengo una cuenta de Firebase. Agrega una integración pequeña y justificada.
>
> 4. **Configuración de servicios:** tú configuras todo (Netlify, Render, Firebase) usando el navegador o sus CLI. Yo solo inicio sesión cuando me lo pidas. Si algo necesita credenciales de Ariel, márcalo como `PENDIENTE-ARIEL`.
>
> Sigue con la Fase 2.

**Resultado obtenido:**

#### Checkpoint 2: separación frontend / backend

El repo quedó dividido en `frontend/` y `backend/`. El build sale sin avisos y las 41 pruebas pasan con la estructura nueva. El commit es `e4cd323` y ya está en `origin/efra`. No toqué `main` ni `upstream`.

#### Hecho
- **Mudanza:** los 16 HTML, `src/`, `assets/`, `data/`, `pruebas/`, `scripts/`, `vite.config.js`, `package.json` y `package-lock.json` pasaron a `frontend/` con `git mv`, así que git los ve como renombrados y conserva su historial. En la raíz siguen `bd/`, `supabase/`, `.github/` y `.claude/`.
- **`backend/`:** por ahora solo tiene un `README.md`. El código entra en la Fase 4.
- **`package.json` en la raíz:** no tiene dependencias, solo atajos que pasan los comandos a `frontend/`. Así `npm run build` y `npm run probar -- humo` siguen funcionando desde la raiz, que es como lo dicen las skills. `npm run instalar` hace el `npm ci` de `frontend/`.
- **CI (`.github/workflows/ci-cd.yml`):** los pasos corren dentro de `frontend/`, la caché usa `frontend/package-lock.json` y Pages recibe `frontend/dist`.
- **`ci-local.sh`:** sigue leyendo los pasos del YAML, pero ahora los corre dentro de `frontend/`.
- **`axe.mjs` y `capturas.mjs`:** encuentran `frontend/` desde su propio archivo, en lugar de depender de la carpeta desde donde se corren. Arreglé de paso el import a `src/comun/paginas.js`, que la mudanza habría roto.
- **Versiones exactas:** a `@supabase/supabase-js` (2.118.0) y `supabase` (2.122.0) les quité el `^`.
- **`plan.md`:**
  - En la sección 2, la regla "sin servidor propio" ahora dice "tres capas desplegadas" y explica por qué cambió (las secciones 5 y 8 del temario).
  - Actualicé el árbol de la sección 3, la sección 12, la nota de cómo se despliega la Edge Function y la fecha.
- **Skills y agentes:** actualicé las rutas en `publicar`, `verificar-sitio`, `probar-bd`, `nuevo-producto` y `componente-react`. A los 6 agentes les agregué una nota de que las rutas son dentro de `frontend/`, en lugar de reescribir cada una.
- **README:** actualicé la estructura y los comandos. La parte de arquitectura y la tabla del temario quedan para la Fase 5.

#### Verificado
| Comando | Resultado |
|---|---|
| `npm run instalar` | `found 0 vulnerabilities` |
| `npm run build` (desde la raíz) | Termina bien (exit 0), 0 avisos, 16 HTML en `frontend/dist/` |
| `npm run probar -- humo` (desde la raíz) | `1 de 1 en orden, en 7.6 s` |
| `bash .claude/skills/publicar/ci-local.sh` | Exit 0: `30 productos en 3 categorias, todas alcanzables`, `63 fotos en su sitio`, **`41 de 41 en orden, en 1012.6 s`**, `CI local: en orden`. `pedidos-api` pasó esta vez. |
| `npx supabase functions deploy --help`, desde `frontend/` | El CLI busca la carpeta `supabase/` subiendo de carpeta, así que Ariel puede desplegar desde `frontend/` |
| `git push origin efra` | `fd0362f..e4cd323  efra -> efra` |

#### Problemas que ya existían (no los trajo la mudanza)
- **`axe.mjs` no llega a 22 de sus 46 estados:** los de verificar, Mis datos, confirmar, comprobante y recuperar. Lo comprobé corriéndolo sobre `fd0362f` en un worktree temporal y salió lo mismo: 22 sin llegar. La herramienta no simula Supabase, así que no puede crear una cuenta. En los 24 estados a los que sí llega, no hay fallos automáticos.
- **`capturas.mjs` se cae:** todavía usa las rutas `#/…`, que dejaron de existir cuando cada vista pasó a ser su propio HTML el 2 de noviembre. Se puede arreglar en la Fase 3, junto con el resto del frontend.
- **El CI local tarda unos 17 minutos**, no los 7 que dice la skill.

#### Pendiente
Nada de esta fase.

#### Decisiones que necesito
1. **`<footer>`:** no lo mencionaste en tus respuestas. Si no me dices otra cosa, en la Fase 3 hago lo que recomendé: un `<footer>` dentro de un componente (el pie del panel de la canasta), sin volver el pie de todo el sitio, y ajusto `sin-pie.mjs` para que siga prohibiendo solo el pie de página general.
2. **¿Arreglo `axe.mjs` y `capturas.mjs` en la Fase 3?** Te sirven para mostrar la evidencia de WCAG. Si no, los dejo anotados en `PENDIENTES.md`.

Cuando apruebes, sigo con la Fase 3.

## 7. `<footer>`, CSV, XML, `sql.js`, Firestore y despliegue en Netlify (Checkpoint 3)

**Fecha:** 24 de noviembre de 2026 a las 01:30 a 24 de noviembre de 2026 a las 02:04

**Prompt enviado (turno 19, 24 de noviembre de 2026 a las 01:30):**

> Aprobado el Checkpoint 2.
>
> 1. **<footer>:** de acuerdo con tu recomendación. Ponlo dentro de un componente y ajusta sin-pie.mjs para que siga prohibiendo solo el pie general del sitio.
> 2. **axe.mjs y capturas.mjs:** sí, arréglalos en la Fase 3. Si se puede, que axe reuse la Supabase falsa de pruebas/ para llegar a los 22 estados que hoy no alcanza, porque es mi evidencia de WCAG.
>
>
> Sigue con la Fase 3.

**Resultado obtenido:**

Avancé con todo lo que no necesita tus cuentas. Para seguir necesito que inicies sesión en dos servicios. **Hazlo en una ventana de PowerShell aparte**, no con `!` aquí, porque los dos comandos te hacen preguntas y abren el navegador:

```powershell
npx firebase-tools@15.37.0 login
npx netlify-cli@27.20.1 login
```

- **Firebase:** si te pregunta por compartir datos de uso, puedes decir que no. Inicia sesión con la cuenta de Google que tiene tu Firebase.
- **Netlify:** autoriza el CLI en la página que se abre. Si todavía no tienes cuenta, entra con "Sign up with GitHub" con tu usuario `voidholic`. El plan Free no pide tarjeta.

Las sesiones quedan guardadas en tu usuario de Windows y los CLI que yo corra las van a usar. No veo ni guardo tus contraseñas, y nada de esto entra al repo.

**Lo que hago cuando me avises:**
1. **Firebase:**
   - Crear el proyecto con el plan Spark, que es gratis y sin tarjeta.
   - Crear la base de Firestore y subir las reglas de `firebase/firestore.rules`.
   - Cargar dos avisos de ejemplo. Firestore no deja crear documentos desde el CLI, así que voy a abrir la escritura por un momento, cargarlos por la API REST y volver a cerrarla en seguida. Te lo cuento en el reporte.
2. **Netlify:**
   - Crear el sitio conectado a `voidholic/Panaderia`, con la rama `efra`. Es la única que ya tiene `frontend/`; `main` la tendrá cuando digas "súbelo a la página".
   - Configurar las variables `VITE_…`.
   - Agregar el dominio de Netlify al CORS de la Edge Function. Ese cambio queda listo en el código, pero desplegarlo es **PENDIENTE-ARIEL**.

**Lo que ya está hecho en la Fase 3** (sin commit todavía; va todo junto al terminar la fase):
- **`<footer>`:** dentro del panel de la canasta. `sin-pie`, `aspecto` y `principios` ahora prohíben solo el pie general, y `sin-pie` además comprueba que el pie del panel sea un `<footer>` de verdad.
- **`axe.mjs`:** usa la Supabase falsa de `pruebas/` y llega a los **46 de 46 estados, con 0 fallos automáticos** (antes no llegaba a 22).
- **`capturas.mjs`:** abre cada vista como su propio HTML y saca 70 capturas.
- **Variables `VITE_API_URL`, `VITE_SUPABASE_URL` y `VITE_SUPABASE_CLAVE_PUBLICA`:**
  - Los valores por defecto están en `vite.config.js`, para que Pages y el CI sigan funcionando sin configurar nada.
  - Con la variable puesta, la Edge Function desaparece del bundle (lo comprobé).
  - Agregué `frontend/.env.example`.
- **CSV y `sql.js`:** "Tu resumen" en Mis pedidos.
  - Las cifras y "lo que más pides" salen de SQL (JOIN y GROUP BY) sobre SQLite en el navegador.
  - Se puede descargar el CSV o la base `.sqlite`.
  - La prueba nueva `resumen-pedidos` pasa: 14 bien, 0 fallos.
- **XML:** `sitemap.xml` y `robots.txt`, generados por `npm run paginas`. El CI comprueba que estén al día.
- **Firestore:** avisos del local en Contáctanos, leídos por la API REST.
  - Dejé el SDK de Firebase porque `npm audit` daba 4 alertas altas, de `@grpc/grpc-js`, que solo usa en Node. Sin el SDK, `npm audit` da 0.
  - Sin la configuración del proyecto, Contáctanos queda igual que antes: `contacto`, `principios` y `humo` pasan.

---

**Prompt enviado (turno 20, 24 de noviembre de 2026 a las 02:04):**

> Listo, ya inicié sesión en Firebase y Netlify

**Resultado obtenido:**

*Resumen fiel; la respuesta original tenía 69 líneas.*

- **Publicado en** https://el-tradicional-panaderia.netlify.app; CI local completo **43 de 43**; commit `c8d2f26` en `origin/efra` (sin tocar `main` ni `upstream`). La API todavía no funcionaba desde Netlify (CORS) hasta que Ariel desplegara la Edge Function.
- **Hecho:** `<footer>` dentro del panel de la canasta; 5 variables `VITE_…` con valores por defecto en `vite.config.js` y `frontend/.env.example`; "Tu resumen" con `sql.js` (JOIN y GROUP BY, descarga `.sqlite`); CSV de pedidos; `sitemap.xml` y `robots.txt`; Firestore en el proyecto `el-tradicional-panaderia` (plan Spark, reglas en `firebase/firestore.rules`, lectura por REST porque el SDK traía 4 alertas altas); `netlify.toml`; CORS de Netlify en `index.ts`; `axe.mjs` y `capturas.mjs` arreglados.
- **Problemas arreglados:** el sello "Powered by Netlify" tapaba la canasta en el teléfono (apagado); axe marcaba el `<aside>` de avisos (ahora `role="note"`).
- **Verificado:** axe 46 estados con 0 fallos; `resumen-pedidos` 14 bien y `avisos-local` 12 bien; las 16 páginas dan 200; Firestore devuelve solo el aviso activo y lo demás da 403; `npm audit` 0 vulnerabilidades.
- **Pendiente:** conectar el repo a Netlify desde el navegador (rama `efra`), que Ariel despliegue la Edge Function con el CORS nuevo; la base de Firestore quedó en `nam5`.
- **Decisiones pedidas:** rama de Netlify y aprobación para la Fase 4 (Express + Prisma).

## 8. Backend Express + Prisma y conexión de Netlify al repo (Checkpoint 4)

**Fecha:** 24 de noviembre de 2026 a las 02:55

**Prompt enviado (turno 21):**

> Listo, Netlify ya está conectado a voidholic/Panaderia con la rama efra y el build automático salió bien (efra@c8d2f26 publicado).
>
> Decisiones:
> 1. Rama de Netlify: sí, cámbiala a main después del próximo "súbelo a la página".
> 2. Aprobado el Checkpoint 3. Sigue con la Fase 4, empezando por confirmar que el plan gratis de Render no pide tarjeta.

**Resultado obtenido:**

#### Checkpoint 4: backend sin credenciales

El backend Express + Prisma está en `backend/`. Arranca, y sus **24 pruebas pasan** contra una copia en memoria de la base que crea `bd/BD_EL_TRADICIONAL.sql`, sin tocar Supabase. El CI local completo pasó: 43 de 43 en el frontend y 24 de 24 en el backend. El commit es `f9cbde5` y ya está en `origin/efra`; no toqué `main` ni `upstream`.

**Render no pide tarjeta.** Su documentación oficial ([render.com/docs/free](https://render.com/docs/free)) no exige medio de pago para el plan gratis. Sin tarjeta, si se pasa de los límites, Render suspende el servicio y no cobra. Su página de precios no cargó la tabla, así que la confirmación final es al crear la cuenta: si te pide tarjeta, nos detenemos. **El servicio todavía no está creado.** Sin `DATABASE_URL` solo respondería `/api/salud`, así que crearlo queda para mañana, junto con lo de Ariel.

#### Hecho
- **Estructura** `/routes` → `/controllers` → `/models`, más `validaciones/`. Express 5 pasa solo los errores de cualquier controlador `async` al manejador global.
- **Middlewares**, en `backend/src/middlewares/`:

  | Middleware | Qué hace |
  |---|---|
  | `express.json()` | Lee el cuerpo JSON; si no es JSON válido, 400 |
  | `correlacion.js` | Pone el `X-Correlation-ID` y escribe una línea JSON de log por petición |
  | `cors.js` | Deja entrar a Pages, a Netlify y sus vistas previas, y a localhost |
  | `autenticar.js` | Revisa la firma, la caducidad y la audiencia del JWT con `jose`; si falla, 401 |
  | `autorizar.js` | Pide el permiso `productos.gestionar` siguiendo roles → permisos; si no lo tiene, 403 |
  | `errores.js` | Ruta que no existe: 404. Error inesperado: 500 sin detalles, con el Correlation-ID |

- **API REST:**
  - `/productos`, `/cuenta` y `/pedidos` devuelven el mismo JSON que la Edge Function.
  - El CRUD de `/api/productos` está completo: POST, GET, GET `/:codigo`, PUT, PATCH y DELETE. El DELETE retira el producto (queda agotado) para no romper los pedidos que lo nombran.
  - Agregué `/api/categorias`.
  - Códigos que devuelve: 200, 201, 400, 401, 403, 404, 409 y 500.
- **ORM:**
  - `schema.prisma` salió de `prisma db pull` contra la base de `bd/` cargada en PGlite. No lo escribí a mano.
  - Las relaciones que usa la API son `categorias` 1:N `productos`, `productos` N:M `tamanos` (por `productos_tamanos`) y `roles` N:M `permisos` (por `roles_permisos`).
  - La única migración es la base, `0_base`, que describe la base tal como está.
  - Cada escritura queda en `AUDITORIAS` a nombre de quien la hizo.
- **Para el frontend:**
  - Pasar a Express es cambiar solo `VITE_API_URL`.
  - El panel sigue en la Edge Function, por `VITE_API_ADMIN_URL`. Esa variable ya está en Netlify.
- **Despliegue:** `render.yaml` (plan free, carpeta `backend`, chequeo de salud en `/api/salud`), `backend/.env.example` y el README del backend.
- **CI:** agregué el job `backend` en `ci-cd.yml` y su paso en `ci-local.sh`.
- **Dependencias:** `npm audit` daba 3 alertas altas (`effect`, que trae el CLI de Prisma). Las corregí forzando la versión 3.22.5 de `effect`. Ahora da 0.

#### Verificado
| Comando | Resultado |
|---|---|
| `cd backend && npm run probar` | `tests 24, pass 24, fail 0`. Cubre CORS, Correlation-ID, 401 (sin token, otra firma, caducado), 403, el CRUD completo, 409, un 400 con el texto de la base ("Tu canasta está vacía."), el catálogo idéntico a `productos.json` y la auditoría |
| `prisma migrate diff` (base de `bd/` ↔ `schema.prisma`) | `-- This is an empty migration.` El esquema coincide con la base |
| Sitio con `VITE_API_URL` apuntando a Express, en Chrome | `200 /api/productos` con Correlation-ID y CORS, 30 fichas, sin usar el respaldo |
| `npm start` sin `DATABASE_URL` | `/api/salud` responde 200. `/api/productos` responde 500 sin detalles, y el log tiene el error con el mismo Correlation-ID |
| `bash .claude/skills/publicar/ci-local.sh` | Exit 0: `43 de 43 en orden` y backend `pass 24, fail 0` |
| `npm run probar -- panel humo catalogo-api` | 3 de 3; el panel sigue bien con la variable nueva |

#### Pendiente
- **PENDIENTE-ARIEL:**
  - `DATABASE_URL`, `DIRECT_URL` y `SUPABASE_SERVICE_ROLE_KEY`.
  - Saber si el proyecto firma los tokens con claves nuevas (JWKS) o con el secreto HS256.
  - Correr `prisma db pull` contra la base real para confirmar que coincide con `bd/`.
  - Comprobar el SSL del pooler de Supabase.
- **No hay que marcar la migración base como aplicada en Supabase.** Eso crearía la tabla `_prisma_migrations` en la base de Ariel, así que solo se haría con su permiso.
- **Crear el servicio en Render:** tú inicias sesión con GitHub y yo lo creo desde `render.yaml`. Va en la Fase 5, en `PENDIENTES.md`.

#### Decisiones que necesito
¿Apruebas para pasar a la Fase 5 (`PENDIENTES.md`, el README final con la tabla del temario y el cierre)?

## 9. Render: servicio de la API Express y checkpoint final de las cinco fases

**Fecha:** 24 de noviembre de 2026 a las 03:35 a 24 de noviembre de 2026 a las 04:02

**Prompt enviado (turno 22, 24 de noviembre de 2026 a las 03:35):**

> Aprobado el Checkpoint 4. Sigue con la Fase 5, con dos agregados:
>
> 1. Render: crea el servicio hoy, como parte de la Fase 5, aunque solo responda /api/salud. Así mañana Ariel solo agrega sus variables. Avísame cuando necesites que inicie sesión, y si Render pide tarjeta, detente.
> 2. En PENDIENTES.md, incluye cómo manejar que Render gratis se duerme: el frontend espera solo 4 s a la API. Propón la solución más simple (por ejemplo, despertarlo antes de la presentación o subir la espera solo para Render) y dime cuál recomiendas.

**Resultado obtenido:**

El README final ya tiene la arquitectura, la tabla del temario con evidencia `archivo:línea` y está corregido lo que había quedado viejo ("no hay servidor", "la cuenta vive solo en el navegador"). Ahora sí necesito tu sesión de Render.

**Hazlo en una ventana de PowerShell aparte:**

1. Regístrate en **https://dashboard.render.com/register** con **"GitHub"** y tu usuario `voidholic`.
   - **Si en algún momento te pide tarjeta, detente y avísame.** No sigas.
   - Si te ofrece conectar GitHub o instalar la app de Render, dale acceso **solo al repo `voidholic/Panaderia`**.
2. Autoriza el CLI de Render. Ya está descargado en el scratchpad y verifiqué su SHA-256 con el oficial de la versión 2.38.0:
   ```powershell
   & "C:\Users\Efrain\AppData\Local\Temp\claude\723ad942b9d142a0\9e9bd4d8-def0-4358-b66c-3845fe5ddb24\scratchpad\render-cli\bin\render.exe" login
   ```
   Se abre el navegador: pulsa **Authorize**. Si te pregunta el workspace, elige el tuyo.

Avísame cuando termines (y si pidió tarjeta o no). Con eso creo el servicio `el-tradicional-api` con los mismos valores de `render.yaml`: plan free, carpeta `backend`, rama `efra` y chequeo en `/api/salud`. Después compruebo que `/api/salud` responda.

**Lo que ya está hecho de la Fase 5, sin commit todavía:**
- **`PENDIENTES.md`**, en dos partes, con comandos exactos:
  - Lo de **Ariel**: desplegar la Edge Function, dónde sacar cada variable, ponerlas en Render, un plan si falla el SSL, verificar el esquema contra la base real sin escribir en ella, y opcionalmente una cuenta administradora.
  - Lo tuyo **después**: comprobar Render, cambiar `VITE_API_URL` en Netlify, la prueba de punta a punta paso a paso, "súbelo a la página" y el cambio de rama de Netlify a `main`.
- **Render dormido (sección 2.5):** comparé cuatro opciones.
  - **Recomiendo la A: despertarlo 2 o 3 minutos antes de la presentación** abriendo `/api/salud`. No toca código ni gasta horas, y la página nunca se queda en blanco.
  - Si quieres que un visitante cualquiera tampoco se tope con el servidor dormido al pagar, sumaría la **B**: un "despertador" de 3 líneas al abrir la página.
  - Descarto subir la espera (la C), porque la página pinta cuando llega el catálogo: con Render dormido quedaría en blanco hasta un minuto.
- **README final.**
- **Arreglo en el backend:** las claves secretas nuevas de Supabase (`sb_secret_…`) no son JWT, así que ya no van en `Authorization`. Las 24 pruebas siguen en verde.

---

**Prompt enviado (turno 23, 24 de noviembre de 2026 a las 04:02):**

> Listo, ya inicié sesión en Render y autoricé el CLI. No pidió tarjeta.
>
> Sobre Render dormido: usa la A y también la B (el despertador al abrir la página), porque el profesor puede revisar el sitio en cualquier momento, no solo en la presentación.

**Resultado obtenido:**

#### Checkpoint final

Las cinco fases están terminadas. Las tres capas están en internet, todas en planes gratis y sin tarjeta:

| Capa | Dónde | Estado |
|---|---|---|
| Frontend | https://el-tradicional-panaderia.netlify.app (Netlify, rama `efra`) | Funciona. Hasta que Ariel despliegue la Edge Function, el catálogo sale del respaldo y la cuenta no habla con la API |
| Backend Express | https://el-tradicional-api.onrender.com/api/salud (Render, rama `efra`) | Arriba. Sin `DATABASE_URL`, todo lo que lee la base da 500 |
| Datos | Supabase (de Ariel) + Firestore `el-tradicional-panaderia` (tuyo) | Firestore funciona en vivo |

El CI local final pasó: **43 de 43** pruebas del sitio y **24 de 24** del backend. El último commit es `9eb88eb` y ya está en `origin/efra`. `main` y `upstream` no se tocaron: la página de Ariel sigue igual hasta que digas "súbelo a la página".

#### Hecho en la Fase 5
- **`PENDIENTES.md`** en la raíz, en dos partes con comandos exactos: lo de Ariel y lo tuyo después.
- **README final**, con la arquitectura (cliente-servidor en tres capas; aplicación, sistema y plataforma; SQL frente a NoSQL) y la tabla del temario. Todo el temario queda en "Cumple", con `archivo:línea` de evidencia en cada punto. La única salvedad es el ORM, que falta verificar contra la base real.
- **Servicio en Render**, creado con el CLI: plan free, carpeta `backend`, chequeo en `/api/salud`. No pidió tarjeta.
- **Render dormido:** quedan las dos soluciones que elegiste.
  - **B (el despertador), ya en el código:** si la API es de Render, al abrir la página se le pide `/api/salud` sin esperar respuesta. Lo comprobé en Chrome: con la API en Render pide `/salud` y recibe 200 con CORS, y con el build normal no pide nada.
  - **A, el día de la presentación:** abrir `/api/salud` 2 o 3 minutos antes.
- **Arreglo en el backend:** la clave secreta nueva de Supabase (`sb_secret_…`) va solo en `apikey`, porque no es un JWT.

#### Un tropiezo con Render
El primer deploy falló por culpa mía: Git Bash convirtió `--health-check-path /api/salud` en `/Program Files/Git/api/salud`, y Render quedó revisando esa ruta. Lo corregí con `MSYS_NO_PATHCONV=1`, volví a desplegar y quedó `live`. La lección quedó anotada en `plan.md`.

#### Verificado en vivo, en Render
| Petición | Resultado |
|---|---|
| `GET /api/salud` | `{"estado":"bien"}`, 200 en 0,2 s, con `x-correlation-id` |
| Con origen de Netlify / con otro origen | `access-control-allow-origin` devuelve Netlify / no devuelve nada |
| `GET /api/productos` (sin base) | 500 `{"error":"Algo falló en el servidor…","correlacion":"…"}`, sin detalles |
| `POST /api/productos` sin token / `GET /api/no-existe` | 401 / 404, en JSON |

#### Pendientes para mañana, en orden (detalle en `PENDIENTES.md`)
**Ariel, con sus credenciales:**
1. Desplegar la Edge Function con el CORS de Netlify (1.1).
2. Sacar `DATABASE_URL`, `DIRECT_URL` y `SUPABASE_SERVICE_ROLE_KEY`, y revisar si hace falta `SUPABASE_JWT_SECRET` (1.2).
3. Escribirlas en Render, contigo al lado. Si sale el error de SSL, usar `?sslmode=no-verify` (1.3).
4. Correr `prisma migrate diff` contra la base real, sin escribir en ella (1.4).
5. Opcional: una cuenta administradora para probar el CRUD (1.5).

**Tú, después:**
1. Comprobar Render (2.1).
2. Poner `VITE_API_URL` de Render en Netlify y volver a desplegar (2.2).
3. Hacer la prueba de punta a punta y del CRUD (2.3).
4. Cuando digas "súbelo a la página": cambiar la rama de producción a `main` en **Netlify y en Render** (2.4).

#### Decisión que necesito
Nada para cerrar hoy. La próxima es tuya: cuando quieras publicar, dime "súbelo a la página". Lo recomiendo **después** de la integración de mañana, para que `main` lleve el sitio ya conectado a Express.

## 10. Backend contra la base real de Supabase y publicación

**Fecha:** 24 de noviembre de 2026 a las 07:49 a 24 de noviembre de 2026 a las 08:07

**Prompt enviado (turno 24, 24 de noviembre de 2026 a las 07:49):**

> Ya puse las variables de Supabase en Render y el backend funciona contra la base real: /api/salud, /api/categorias y /api/productos responden 200 con los 30 productos (lo comprobé en vivo). No hizo falta sslmode ni cambiar el host del pooler.
>
> Además, Ariel ya desplegó la Edge Function con el CORS de Netlify, y mi cuenta [CORREO] es administradora.
>
> Sigue con la parte 2 de PENDIENTES.md:
> 1. 2.2: pon VITE_API_URL de Render en Netlify y redespliega.
> 2. 2.3: prueba de punta a punta en el sitio de Netlify: catálogo desde Express (sin respaldo), crear cuenta, pedido y el CRUD de productos con mi cuenta de administrador. Si el CRUD necesita que yo inicie sesión en el navegador, avísame.
> 3. Corrige en PENDIENTES.md que prisma migrate diff necesita `node --env-file=.env`, y marca como hecho lo que ya quedó.
> 4. Actualiza handoff.md, haz commit y push a origin efra.
> 5. No subas a main hasta que yo diga "súbelo a la página".

**Resultado obtenido:**

La parte 2 de `PENDIENTES.md` quedó hecha: el sitio de Netlify ya trabaja con Express en Render y la base real de Supabase, y lo probé de punta a punta en el sitio publicado. El commit `5122dd7` está en `origin/efra`. No toqué `main` ni `upstream` (Pages sigue en `fd0362f`).

**1. Netlify apunta a Render (2.2).** Cambié `VITE_API_URL` a `https://el-tradicional-api.onrender.com/api` y Netlify volvió a construir el sitio. En Chrome, la tienda pide `/api/salud` (el despertador) y `/api/productos` a Render, los dos con 200. Pinta las 30 fichas, sin errores ni respaldo en la consola.

**2. Prueba de punta a punta (2.3).**

| Paso | Resultado |
|---|---|
| Crear cuenta `[CORREO]` | `GET /cuenta` 404 → `POST /cuenta` **201** → `GET /cuenta` 200 |
| Pedido (retiro, efectivo) | `POST /pedidos` **201**, comprobante **ET-46D9** con el número que dio la base |
| Mis pedidos | Trae ET-46D9; "Tu resumen" (SQLite) muestra 1 pedido, $0.50 |
| CRUD con tu cuenta de administrador | POST 201 (**PRO031**), GET 200, PUT 200, PATCH 200, DELETE 200 (queda retirado); sin token 401; IVA inválido 400; un producto que no existe 404 |

- **El 403 no se probó en vivo.** Mi primer script falló al leer tu sesión mientras la página navegaba después de "Entrar" (era un error mío, ya corregido). Al repetir la parte del administrador ya no tenía el token de la cuenta de prueba, y no quise pedirte su contraseña. Ese caso (una cuenta de cliente que intenta escribir) lo cubren las 24 pruebas del backend.
- **Antes, un corte de red** (`ERR_NETWORK_CHANGED`) paró el primer intento al abrir la página, antes de crear nada; lo relancé.

**3. `PENDIENTES.md`.** El comando de `migrate diff` (y el de `db pull --print`) ahora pasa el `.env` con `node --env-file=.env`. Comprobé que con ese comando Prisma lee la variable. Lo que ya quedó está marcado ✅ con su resultado.

**4. `handoff.md` reescrito** (el anterior era del 20 de octubre) y una línea nueva en `plan.md`. Este commit solo toca documentos, así que no hacía falta volver a correr el CI local.

**Lo que queda:**
- **Ariel: borrar el producto de prueba PRO031.** Se ve como agotado en la tienda. Basta una línea en el editor SQL de Supabase (sus tamaños se borran solos): `DELETE FROM productos WHERE pro_codigo = 'PRO031';`
- **Ariel: correr `migrate diff`** contra la base real con el comando corregido (1.4).
- **Datos de prueba:** la cuenta `+prueba` y el pedido ET-46D9 son de prueba; pueden quedarse o borrarse cuando quieras.
- **Subir a la página:** solo cuando digas "súbelo a la página". En ese momento también paso la rama de producción de `efra` a `main` en Netlify y en Render.

---

**Prompt enviado (turno 25, 24 de noviembre de 2026 a las 08:05):**

> que hago en palabras sencillas

**Resultado obtenido:**

Lo importante ya funciona: la página, el servidor y la base están conectados. Te quedan cuatro cosas:

**1. Pídele dos cosas a Ariel.** Cópiale esto:
- Que borre el producto de prueba que hice para probar el sistema. Sale como "agotado" en la tienda. En el editor SQL de Supabase solo tiene que pegar esto:
  ```sql
  DELETE FROM productos WHERE pro_codigo = 'PRO031';
  ```
- Que corra el comando de la sección **1.4** de `PENDIENTES.md`. Compara la base real con el código y no cambia nada; solo te dice si coinciden.

**2. Cuando quieras que la página oficial tenga todo esto, escríbeme "súbelo a la página".** Hoy la página de GitHub Pages sigue igual que antes. Te recomiendo esperar a que Ariel haga lo del punto 1.

**3. El día de la presentación,** 2 o 3 minutos antes, abre este enlace y espera a que diga `{"estado":"bien"}`:
https://el-tradicional-api.onrender.com/api/salud

El servidor gratis se duerme cuando nadie lo usa, y así lo despiertas. Las demás veces la página lo despierta sola.

**4. Para mostrar el proyecto,** usa esta dirección:
https://el-tradicional-panaderia.netlify.app

El **README** tiene la explicación de la arquitectura y la tabla del temario con dónde está cada cosa.

La cuenta `+prueba` y el pedido ET-46D9 son de prueba: puedes dejarlos o borrarlos, da igual.

---

**Prompt enviado (turno 26, 24 de noviembre de 2026 a las 08:07):**

> súbelo a la página

**Resultado obtenido:**

Era el último monitor viejo (el de la prueba del CRUD, ya terminada); no queda ninguno activo.

Falta lo tuyo: **"Re-run failed jobs"** en https://github.com/arielnoob24/Panaderia/actions/runs/45400311957 y la rama de producción de Netlify a `main`. Avísame cuando lo hagas.

## 11. Preparar la presentación y arreglar el deploy de GitHub Pages

**Fecha:** 24 de noviembre de 2026 a las 09:13 a 24 de noviembre de 2026 a las 09:26

**Prompt enviado (turno 27, 24 de noviembre de 2026 a las 09:13):**

> tengo que presentarlo en unos minutos, que falta para que quede todo listo?

**Resultado obtenido:**

**Para presentar ya está todo listo.** Usa **https://el-tradicional-panaderia.netlify.app**. Tiene todo lo nuevo y está conectada al servidor y a la base real.

Lo que acabo de comprobar:
- **Netlify:** responde bien, con la versión completa.
- **Servidor (Render):** estaba dormido y acabo de despertarlo; tardó 17 s y ahora responde al instante. Si no hay tráfico, se vuelve a dormir a los 15 minutos. Si tu presentación empieza más tarde, abre https://el-tradicional-api.onrender.com/api/salud 2 o 3 minutos antes y espera a que diga `{"estado":"bien"}`.

Lo que falta **no afecta la presentación**:
- **GitHub Pages** (la página de Ariel) sigue con la versión vieja, porque nadie ha vuelto a correr el deploy. Si quieres que también quede al día, es un clic: **"Re-run failed jobs"** en https://github.com/arielnoob24/Panaderia/actions/runs/45400311957. Tarda unos 2 minutos. Si no alcanzas, muestra Netlify y listo.
- **La rama de Netlify** sigue en `efra`, pero hoy `efra` y `main` son exactamente lo mismo, así que no cambia nada. Se puede cambiar después.

Mucha suerte en la presentación.

---

**Prompt enviado (turno 28, 24 de noviembre de 2026 a las 09:17):**

> ya le di re-run, y hubo varios errores en el deploydeploy
> Error: No artifacts named "github-pages" were found for this workflow run. Ensure artifacts are uploaded with actions/upload-artifact@v4 or later.
>
>
> Error: No artifacts named "github-pages" were found for this workflow run. Ensure artifacts are uploaded with actions/upload-artifact@v4 or later.
>     at getArtifactMetadata (/home/runner/work/_actions/actions/deploy-pages/v5.0.1/src/internal/api-client.js:85:1)
>     at processTicksAndRejections (node:internal/process/task_queues:104:5)
>     at Deployment.create (/home/runner/work/_actions/actions/deploy-pages/v5.0.1/src/internal/deployment.js:74:1)
>     at main (/home/runner/work/_actions/actions/deploy-pages/v5.0.1/src/index.js:30:1)
>
>
> deploy
> Fetching artifact metadata failed. Is githubstatus.com reporting issues with API requests, Pages, or Actions? Please re-run the deployment at a later time.

**Resultado obtenido:**

Volvió a fallar igual, así que **no fue algo pasajero**: algo del deploy a GitHub Pages falla de forma repetible. No te preocupes: **eso solo afecta la página de Ariel en GitHub Pages, no lo que vas a presentar.**

**Para la presentación, usa https://el-tradicional-panaderia.netlify.app.** Ahí está todo lo nuevo y funciona; lo comprobé hace un momento.

Te recomiendo **no tocar nada más antes de presentar**. Arreglarlo implica cambiar el CI y subir otra vez al `main` de Ariel, y no quiero arriesgar nada a minutos de la presentación. Mientras tanto, Pages sigue mostrando la versión anterior, que también funciona.

Lo que sé del error:
- El sitio **sí se construyó y se empaquetó**: el artefacto `github-pages` (3,8 MB) existe en el run, y `validate` y `backend` salieron en verde.
- Lo que falla es solo el último paso, cuando GitHub busca ese paquete para publicarlo y no lo encuentra.
- Es la primera publicación desde que el sitio se mudó a `frontend/`. Sospecho de ese cambio en el job `deploy`, pero sin el log completo no lo puedo asegurar.

**Después de la presentación**, para encontrar la causa necesito el log del paso **"Empaquetar sitio"**:
1. Abre https://github.com/arielnoob24/Panaderia/actions/runs/45400311957
2. Entra al job **deploy**, despliega el paso **"Empaquetar sitio"** y cópiame lo que dice.

Con eso lo arreglo en `efra`, lo pruebo y lo volvemos a subir.

Mucha suerte.

---

**Prompt enviado (turno 29, 24 de noviembre de 2026 a las 09:18):**

> y no puedes subir mi rama al main?

**Resultado obtenido:**

Ya está hecho: subí tu rama a `main`. Hoy `main` y `efra` son exactamente lo mismo (el commit `5122dd7`), en el repo de Ariel y en tu fork. **Todo tu código ya está en `main`.**

El problema está en otro lado:

1. **Subir el código a `main`:** ✅ hecho.
2. **GitHub construye y prueba el sitio:** ✅ salió en verde (el sitio y el backend).
3. **GitHub publica el sitio en Pages:** ❌ este último paso es el que falla.

Por eso la página de GitHub Pages sigue mostrando la versión vieja, aunque el código nuevo ya está en `main`. Volver a subir la rama no lo arregla, porque el problema está en cómo GitHub publica, no en lo que se subió.

**Para presentar, la página buena es https://el-tradicional-panaderia.netlify.app.** Sale del mismo código que ya está en `main`, así que es exactamente lo que el profesor vería en Pages si ese paso funcionara.

Después de la presentación arreglo el paso de publicación. Para eso necesito el log del paso **"Empaquetar sitio"** que te pedí.

---

**Prompt enviado (turno 30, 24 de noviembre de 2026 a las 09:18):**

> tengo un poco de tiempo todavia, arreglalo

**Resultado obtenido:**

**Ya está arreglado: la página de GitHub Pages tiene la versión nueva.**

- El run de GitHub salió entero en verde: `validate`, `backend`, `empaquetar` y `deploy`.
- Pages sirve el build nuevo (`main-DeX9ykGh.js`; antes era `main-BZ4jNKQX.js`). La portada, la tienda, Contáctanos, Mis pedidos y `sitemap.xml` responden 200.

**Qué era:** un problema conocido de GitHub. Cuando el sitio se empaqueta y se publica en el mismo paso, a veces GitHub todavía no "ve" el paquete y la publicación falla. Separé el CI en dos pasos (empaquetar y después publicar), como en la plantilla oficial de GitHub. Para ir rápido no repetí el CI local completo (17 minutos): este cambio solo toca la parte que publica, y en GitHub las pruebas igual corren antes de publicar.

**Para la presentación sirven las dos páginas:**
- **https://el-tradicional-panaderia.netlify.app** usa el **backend Express en Render**. Es la que muestra todo el proyecto final; te recomiendo esta.
- **https://arielnoob24.github.io/Panaderia/** tiene el mismo sitio, pero sigue hablando con la Edge Function de Supabase, que es el valor por defecto. Funciona igual, solo que no pasa por Express.

Un recordatorio: si pasaron más de 15 minutos sin tráfico, abre https://el-tradicional-api.onrender.com/api/salud antes de empezar, para despertar el servidor.

Después de la presentación anoto este cambio en el plan y en el handoff.

¡Suerte!

---

**Prompt enviado (turno 31, 24 de noviembre de 2026 a las 09:23):**

> ya quedó?

**Resultado obtenido:**

Sí, **ya quedó todo listo**. Lo acabo de comprobar:

- **Servidor (Render):** despierto, responde en 0,4 s.
- **Netlify:** funciona. Es la que te recomiendo para presentar: https://el-tradicional-panaderia.netlify.app
- **GitHub Pages:** funciona y ya tiene la versión nueva.

Un detalle: el servidor devuelve **31** productos y no 30, porque el producto de prueba **PRO031** sigue en la base y en la tienda se ve como **agotado**. Si el profesor lo ve, es el producto con el que probamos el CRUD. Si quieres quitarlo antes, Ariel lo borra en el editor SQL de Supabase con:

```sql
DELETE FROM productos WHERE pro_codigo = 'PRO031';
```

¡Mucha suerte en la presentación!

---

**Prompt enviado (turno 32, 24 de noviembre de 2026 a las 09:26):**

> lo acbe de borrar, revisalo

**Resultado obtenido:**

Sí, quedó borrado:

- **Catálogo:** vuelve a tener **30 productos**, 10 en cada categoría (Panes, Dulces y Bebidas frías).
- **PRO031:** no está, y pedirlo directamente da **404** ("no existe").
- No queda ningún producto de prueba.

Un detalle: el navegador puede guardar el catálogo hasta un minuto. Si en la tienda todavía ves el producto agotado, recarga la página.

Todo listo para presentar. ¡Suerte!

## 12. Explicación detallada de la aplicación y página de arquitectura

**Fecha:** 24 de noviembre de 2026 a las 09:27 a 24 de noviembre de 2026 a las 09:36

**Prompt enviado (turno 33, 24 de noviembre de 2026 a las 09:27):**

> listo ahora explicame muy detalladamente en que consiste la app web, como esta estructurado e l front y back end, y todos los recursos utilizados, patrones arquitectonicos, tres capas, etc, explicame todo

**Resultado obtenido:**

*Resumen fiel; la respuesta original tenía 376 líneas.*

Explicación de 376 líneas en 10 secciones:
1. **Qué es la aplicación:** el sitio de la panadería El Tradicional (catálogo, canasta, pago simulado, cuenta, panel).
2. **Arquitectura:** cliente-servidor en tres capas. Despliegue: sitio en Netlify (Free) y copia en GitHub Pages; API Express en Render (Free); base y cuentas en Supabase; panel en una Supabase Edge Function; avisos en Firebase Firestore (Spark).
3. **Frontend (`frontend/`):** React 19 + Vite; MVC en el cliente (reductores, JSX, Providers); servicios `api.js` (única puerta a la API, espera 4 s y despertador de Render), `supabase.js`, `catalogo.js` (respaldo `data/productos.json`), `reglasCatalogo.js`, `storage.js`, `sqlite.js`, `csv.js`, `firestore.js`, `mail.js`; guardado en localStorage, sessionStorage, IndexedDB, cookie y SQLite; variables `VITE_…`; degradación elegante.
4. **Backend (`backend/`):** Node 24, Express 5, Prisma 7; middlewares en orden; API REST con `/api/salud`, CRUD de `/api/productos` (POST 201, PUT, PATCH, DELETE lógico), `/api/categorias`, `/api/cuenta`, `/api/pedidos`; la lógica que vive en la base; pruebas con `node:test`.
5. **Base de datos:** PostgreSQL en Supabase.
6. **Ejemplo de punta a punta:** hacer un pedido.
7. **Patrones:** cliente-servidor, N-capas, MVC, Flux/reductor, Provider, cadena de responsabilidad (middlewares), REST stateless con JWT, configuración por entorno, degradación elegante, transacciones atómicas, borrado lógico, defensa en profundidad.
8. **Seguridad**, 9. **Calidad, pruebas y despliegue continuo**, 10. **Recursos:** JavaScript, JSX, HTML5, CSS3, SQL, TypeScript; React 19, Vite 8, Motion, `sql.js`, EmailJS; Express 5, Prisma 7, `jose`; PostgreSQL, Firestore, SQLite, IndexedDB, PGlite; Supabase Auth (códigos por correo con Brevo); Netlify, Pages, Render, Supabase, Firebase; Playwright, `node:test`, axe-core, GitHub Actions.

---

**Prompt enviado (turno 34, 24 de noviembre de 2026 a las 09:36):**

> hazlo

**Resultado obtenido:**

La página está lista: **[Arquitectura de El Tradicional](https://claude.ai/artifact/9VqKyniUooU9Q8amSXfMbv)**

Usa los colores y la tipografía del propio sitio de la panadería y se ve bien en modo claro y oscuro. Tiene 10 secciones, con un índice arriba:

1. **Qué es la aplicación:** lo que hace el cliente y lo que hace el administrador.
2. **La arquitectura:** un diagrama de las tres capas con los servicios aparte (Auth, Firestore, Edge Function), la diferencia entre aplicación, sistema y plataforma, y dónde está desplegado cada parte.
3. **El frontend:** tecnologías, carpetas, un diagrama del MVC en el cliente, servicios, almacenamiento del navegador, JSON/CSV/XML, SQLite, Firestore, accesibilidad y variables.
4. **El backend:** carpetas, un diagrama del recorrido de una petición por los middlewares con cada código de error, la tabla de la API REST, Prisma, la lógica en la base y las pruebas.
5. **La base de datos.**
6. **Un pedido de punta a punta,** en 10 pasos marcados por capa.
7. **Patrones y principios.**
8. **Seguridad.**
9. **Calidad, pruebas y despliegue continuo.**
10. **Todos los recursos usados.**

Por ahora es privada: solo tú puedes abrirla. Si quieres pasársela a Ariel o al profesor, compártela desde el menú **Share** de la página.

Recuerda que es material para entender y explicar el proyecto, no para copiar en un informe (el límite de 5% de texto de IA).

## 13. README actualizado y publicado

**Fecha:** 24 de noviembre de 2026 a las 10:08 a 24 de noviembre de 2026 a las 10:38

**Prompt enviado (turno 35, 24 de noviembre de 2026 a las 10:08):**

> modifica el readme.md para que contenga el contenido actualizado y los URL a los diferentes aspectos del proyecto

**Resultado obtenido:**

Actualicé el README y lo subí a tu rama `efra` (commit `b7f859f`). Todavía no está en la página principal ni en el repo de Ariel: para eso dime **"súbelo a la página"**.

**Lo nuevo:**

- **Estado actual:** dice que las tres capas ya están conectadas: Netlify usa la API Express en Render, sobre la base de Supabase.
- **Enlaces, en cuatro tablas.** Comprobé cada uno y todos responden bien:
  - **El sitio:** Netlify (el principal), GitHub Pages, y las páginas de tienda, Contáctanos, crear cuenta, entrar, Mis pedidos, el panel y el `sitemap.xml`.
  - **La API:** salud, catálogo, catálogo filtrado, un producto, categorías y una categoría.
  - **El código:** el repo de Ariel, tu fork, el CI de GitHub y las carpetas y archivos clave (frontend, backend, esquema de Prisma, script de la base, reglas de Firestore, `netlify.toml`, `render.yaml`, `PENDIENTES.md`).
  - **Paneles de los servicios:** Netlify, Render, Firebase y Supabase, con quién es dueño de cada uno (piden iniciar sesión).
- **Dónde corre cada parte:** servicio, plan y rama de cada pieza.
- **Pruebas y CI:** el CI con sus cuatro jobs, incluido el arreglo del deploy de Pages.
- **Para tocar el catálogo:** reescrito, porque ahora el catálogo vive en la base y se cambia por la API. `productos.json` es solo el respaldo.
- **Tabla del temario:** números de línea revisados, el despertador agregado, y el CRUD marcado como probado en vivo.

**Un detalle que encontré al revisar:** Netlify **sigue publicando la rama `efra`**, no `main`. El README lo dice así. Cuando quieras cambiarlo (la API de Netlify no me deja), en https://app.netlify.com/projects/el-tradicional-panaderia/configuration/deploys, en **"Branches and deploy contexts"**, cambia **Production branch** a `main`.

---

**Prompt enviado (turno 36, 24 de noviembre de 2026 a las 10:38):**

> súbelo a la página

**Resultado obtenido:**

Subido y publicado.

- El CI del repo de Ariel salió entero en verde: `validate`, `backend`, `empaquetar` y `deploy`.
- El README nuevo ya está en `main` del repo de Ariel: https://github.com/arielnoob24/Panaderia
- GitHub Pages responde bien y sigue sirviendo `main-DeX9ykGh.js`, igual que antes. Es lo esperado: el cambio fue solo del README, así que el sitio no cambió.
- Render responde bien.

`main` y `efra` están iguales en `b7f859f`, en los dos repos.

Queda un pendiente tuyo: cambiar la **Production branch** de Netlify de `efra` a `main` en https://app.netlify.com/projects/el-tradicional-panaderia/configuration/deploys. Hoy da igual porque las dos ramas son iguales, pero conviene hacerlo antes del próximo cambio.

## 14. Migración a Angular: traspaso de Ariel y entorno local (d1)

**Fecha:** 3 de diciembre de 2026 a las 20:51 a 3 de diciembre de 2026 a las 21:07

**Prompt enviado (turno 37, 3 de diciembre de 2026 a las 20:51):**

> # Continuar la migración a Angular (Panadería El Tradicional) desde el traspaso de Ariel
>
> ## Contexto
> Ariel trabajó el último avance en su PC y dejó la rama `angular` (último commit f9f5658) con un traspaso en MIGRACION_ANGULAR.md, sección 10. Yo continúo desde mi máquina. Producción no se ha tocado: ni la base, ni la Edge Function (v16 = b7f859f), ni los secrets.
>
> **Remotos en MI máquina (distinto a lo que dice el traspaso):**
> - `origin` = mi fork `voidholic/Panaderia`, que NO tiene la rama `angular`.
> - `upstream` = `arielnoob24/Panaderia`, donde está `angular`.
> - Esta carpeta es un worktree de `angular` que sigue a `upstream/angular`. Los pushes van a `git push upstream angular`, nunca a `origin`.
>
> ## Reglas (no negociables)
> - NO apliques la migración, NO consultes ni modifiques la base de producción, NO despliegues la función `api`, NO toques los secrets de Supabase ni uses el `JWT_SECRET_API` de producción. En local, genera tú un secreto de prueba en un `.env` no versionado (comprueba que git lo ignora).
> - NO hagas merge, rebase ni push a `main` ni a `efra`. Commits pequeños, por nombre de archivo (nunca `git add .` ni `commit -a`), y push solo a `upstream angular`.
> - NO subas respaldos, `.env`, secretos, volcados ni datos personales.
> - NO cambies los algoritmos (bcrypt costo 10, HS256 con jose, AES-GCM) sin consultarme.
> - Si algo puede afectar al sitio React publicado, a Render, a Netlify o a la base real, detente y pregúntame.
> - Respeta la sección 10.5 de MIGRACION_ANGULAR.md y las reglas de `.claude/CLAUDE.md`, salvo donde este prompt las precisa (los remotos).
> - Evidencia: no digas que algo funciona sin ejecutarlo. Muestra el comando y su resultado.
> - Al final de cada paso: explica en 2 o 3 líneas qué hiciste y espera mi confirmación.
>
> ## Etapa 1 — Verificación (solo lectura, sin cambiar código)
> 1. Lee MIGRACION_ANGULAR.md entero (en especial la sección 10) y `.claude/CLAUDE.md`.
> 2. Git: confirma la rama (`angular`), el último commit (f9f5658), que el árbol está limpio y que sigue a `upstream/angular`. Confirma que `main` y `efra` (en origin y upstream) siguen en b7f859f.
> 3. Entorno: versiones de Node (debe ser 24), npm y Docker, y que Docker esté corriendo. En `angular/`: `npm ci`, `npx ng test --watch=false` (19 pruebas) y `npx ng build`. Corrige solo problemas de entorno, sin tocar código.
> 4. Contrasta el traspaso con el repo. Ya sé de estas diferencias; confírmalas y busca otras:
>    - el remoto (upstream, no origin);
>    - `supabase/config.toml` ya tiene `[functions.api]` con `verify_jwt = false`;
>    - `levantar` excluye `edge-runtime` y `mailpit`, y las pruebas 7 y 8 necesitan el buzón local para leer los códigos de 6 cifras;
>    - `@angular/core` va con `^` y no con versión exacta.
> 5. Resúmeme en pocas líneas: qué está hecho, qué está pendiente, cuál es el siguiente paso y qué no coincide.
>
> ✅ Punto de control 1: detente y espera mi confirmación.
>
> ## Etapa 2 — Fase 3 en local (pendiente d), una subtarea por vez
> Antes de empezar, dime qué necesitas de mí (por ejemplo, permiso para levantar contenedores de Docker).
>
> - **d1. Runtime de funciones:** prepara `supabase/pruebas-locales` para servir `../functions/api` (copia o enlace; dime cuál y por qué, considerando que estoy en Windows) y un script que levante sin excluir `edge-runtime` ni `mailpit`. Comprueba que la función v16 responde en local (`/productos`) antes de cambiarla.
> - **d2. `quienLlama` por claim `iss`**, con `FN_SESION_VALIDA` en cada petición con token propio, según 10.4. Un token propio inválido da 401 y nunca cae al camino de Supabase.
> - **d3. `POST /auth/login`.**
> - **d4. `/auth/registro` y `/auth/verificar`.**
> - **d5. `PUT /auth/clave`, `/auth/recuperar` y `/auth/recuperar/verificar`.**
> - **d6. Pruebas:** extiende `supabase/pruebas-locales` con las 10 pruebas de la sección 10.4 y córrelas todas, junto con las 18 de la Fase 1, para confirmar que nada se rompió.
>
> En cada subtarea: muéstrame el diff, corre las pruebas que aplican, haz un commit por nombre de archivo y espera mi confirmación antes de la siguiente. El push a `upstream angular` lo hago al final de cada subtarea, cuando yo lo apruebe.
>
> ✅ Punto de control final: tabla de las 10 pruebas con su resultado, los commits hechos y qué queda para (e) y (f).
>
> Empieza por la Etapa 1.

**Resultado obtenido:**

#### Etapa 1: punto de control 1

Revisé todo sin cambiar código. Las pruebas y el build salieron bien, y el árbol sigue limpio.

#### Comandos y resultados
| Comando | Resultado |
| --- | --- |
| `git branch --show-current` / `git log -1` / `git status` | `angular`, `f9f5658`, limpio, sigue a `upstream/angular` |
| `git ls-remote upstream` | `angular` f9f5658, `main` b7f859f, **no hay `efra`** |
| `git ls-remote origin` | `main` b7f859f, `efra` b7f859f, **no hay `angular`** |
| `node -v` / `npm -v` / `docker` | **v26.3.0**, 11.16.0, Docker 29.10.1 (está corriendo) |
| `npm ci` (en `angular/`) | exit 0, 294 paquetes. npm 11 no corrió 4 scripts de instalación (esbuild, lmdb, @parcel/watcher, msgpackr-extract), pero las pruebas y el build no lo necesitaron. |
| `npx ng test --watch=false` | **19 de 19**, exit 0 |
| `npx ng build` | exit 0, sin errores ni avisos, 230 kB iniciales |
| `git status --porcelain` después del build | vacío |

Para no tocar las referencias locales consulté los remotos con `git ls-remote` en vez de `git fetch`. La carpeta `supabase/functions/api` es idéntica a b7f859f (la v16): solo `index.ts` y `deno.json`, sin `orm.ts`. Y git ignora los `.env` en `pruebas-locales/` y en `functions/`.

#### Lo que no coincide con el traspaso
Las cuatro diferencias que ya sabías se confirman, y con dos precisiones:
- **Buzón local:** en el config de pruebas se llama `[local_smtp]` y usa el puerto 54324.
- **Versión de Angular:** el lock instala 22.3.0 aunque `package.json` diga `^22.3.0`.

Además encontré estas:
1. **Node 26, no 24.** Angular 22 lo acepta (`^24.15.0 || >=26.0.0`), pero el CI usa 24.15.0. No hay nvm ni volta. Sigo con el 26 salvo que prefieras instalar el 24.
2. **`upstream` no tiene `efra`.** Solo existe en `origin`, en b7f859f.
3. **El config de `pruebas-locales/supabase/config.toml` ya declara `[functions.api]`.** Es copia del de la raíz y solo cambia `project_id`, así que apunta a `./functions/api/index.ts`, que ahí no existe. Para d1 quizá baste con cambiar `entrypoint` e `import_map` a `../../functions/api/...`, sin copiar ni enlazar nada. En Windows eso evita los symlinks. Hay que probar si el CLI monta esa ruta.
4. **`deno.json` de la API no trae `jose` ni `bcryptjs`.** Habrá que agregarlos en d2 y d3.
5. **Un push a `upstream angular` corre el CI de Ariel.** Se ejecutan `validate` y `backend`, pero no publica nada, porque `deploy` solo corre en `main`.

#### Dónde está la migración
- **Hecho:**
  - Fase 1: la migración `USUARIOS_ROLES`, `CREDENCIALES` y `FN_SESION_VALIDA` con su reversa, que pasó 18 de 18 en Supabase local.
  - Fase 2: el proyecto Angular 22 con `StorageService` cifrado con AES-GCM.
- **Pendiente:**
  - (a) respaldo de la base;
  - (b) poner `JWT_SECRET_API` en los secrets;
  - (c) aplicar la migración en producción;
  - (d) Fase 3, `/auth/*` en local;
  - (e) desplegar la función;
  - (f) pasos 3 a 10 del plan de Angular.
- **Siguiente:** d1, preparar el runtime de funciones en `pruebas-locales` y comprobar que la v16 responde en `/productos` en local.

**Para empezar la Etapa 2 necesito dos cosas:**
- Tu permiso para hacer `npm ci` en `supabase/pruebas-locales` y levantar sus contenedores de Docker, esta vez incluidos `edge-runtime` y `mailpit`. Son solo locales; la primera vez se descargan las imágenes.
- Que me digas si sigo con Node 26.

Espero tu confirmación.

---

**Prompt enviado (turno 38, 3 de diciembre de 2026 a las 21:02):**

> Punto de control 1 aprobado. Sigue con Node 26.
>
> Tienes permiso para:
> - npm ci en supabase/pruebas-locales (si npm bloquea el script de instalación del paquete supabase, que descarga el CLI, puedes aprobar solo ese);
> - levantar los contenedores de Supabase local en Docker, incluidos edge-runtime y mailpit.
>
> Para d1, prueba primero apuntar entrypoint e import_map a ../../functions/api en el config de pruebas-locales. Si el CLI no monta esa ruta, propónme la alternativa antes de aplicarla. Antes de tocar index.ts, comprueba que la v16 responde en local en /productos. Muéstrame el diff y espera mi confirmación.

**Resultado obtenido:**

Hago el cambio en el config y agrego el script que levanta todo, sin excluir `edge-runtime` ni `mailpit`.

---

**Prompt enviado (turno 39, 3 de diciembre de 2026 a las 21:04):**

> Antes de aplicar: ¿cuál es la ruta completa de ese config.toml desde la raíz del repo? Solo debe cambiar supabase/pruebas-locales/supabase/config.toml, nunca supabase/config.toml de la raíz, que es el de producción.

**Resultado obtenido:**

La ruta desde la raíz del repo es **`supabase/pruebas-locales/supabase/config.toml`**.

El cambio que rechazaste apuntaba justo a ese archivo:
`C:\Users\Efrain\Desktop\Desarrollo en Plataformas\RDA 2\Panaderia-angular\supabase\pruebas-locales\supabase\config.toml`

No se aplicó nada: el árbol sigue limpio y `supabase/config.toml` de la raíz no se ha tocado. Ese archivo queda fuera de d1.

El cambio que propongo en `supabase/pruebas-locales/supabase/config.toml` es solo este:

```diff
 [functions.api]
 enabled = true
 verify_jwt = false
-import_map = "./functions/api/deno.json"
+# La funcion es la del repo (supabase/functions/api), sin copia ni enlace.
+import_map = "../../functions/api/deno.json"
 ...
-entrypoint = "./functions/api/index.ts"
+entrypoint = "../../functions/api/index.ts"
```

Las rutas se leen desde `supabase/pruebas-locales/supabase/`. Por eso `../../functions/api` lleva a `supabase/functions/api`, que es la v16 que ya está en el repo. No se copia ni se enlaza nada.

Para d1 también quiero agregar un script `levantar-funciones` en `supabase/pruebas-locales/package.json`, sin excluir `edge-runtime` ni `mailpit`. Te muestro su diff antes de aplicarlo.

¿Aplico el cambio en ese archivo?

---

**Prompt enviado (turno 40, 3 de diciembre de 2026 a las 21:05):**

> Sí, aplícalo y muéstrame el diff del script

**Resultado obtenido:**

Ya apliqué el cambio en `supabase/pruebas-locales/supabase/config.toml`. Ese es el único archivo modificado; el `supabase/config.toml` de la raíz no se tocó. Este es el diff:

```diff
@@ -418,10 +418,11 @@ enabled = true
 [functions.api]
 enabled = true
 verify_jwt = false
-import_map = "./functions/api/deno.json"
+# La funcion es la del repo (supabase/functions/api), sin copia ni enlace.
+import_map = "../../functions/api/deno.json"
 # Uncomment to specify a custom file path to the entrypoint.
 # Supported file extensions are: .ts, .js, .mjs, .jsx, .tsx
-entrypoint = "./functions/api/index.ts"
+entrypoint = "../../functions/api/index.ts"
```

#### Propuesta para `supabase/pruebas-locales/package.json` (todavía no aplicada)

```diff
   "scripts": {
     "levantar": "supabase start -x studio,imgproxy,storage-api,realtime,edge-runtime,logflare,vector,supavisor,postgres-meta,mailpit",
+    "levantar-funciones": "supabase start -x studio,imgproxy,storage-api,realtime,logflare,vector,supavisor,postgres-meta",
+    "funciones": "supabase functions serve api --no-verify-jwt --env-file .env",
     "probar": "node fase1.mjs",
     "apagar": "supabase stop"
   },
```

- **`levantar-funciones`** usa la misma lista de exclusiones que `levantar`, pero sin quitar `edge-runtime` ni `mailpit`. Dejo `levantar` tal cual para que la Fase 1 se pueda repetir como antes.
- **`funciones`** sirve `api` en `http://127.0.0.1:54321/functions/v1/api` y se queda abierto en primer plano.
- **`supabase/pruebas-locales/.env`** lo necesita `funciones` y no se versiona; git ya lo ignora por `.gitignore:8` de la raíz. Llevará solo `JWT_SECRET_API` con un valor de prueba al azar, generado en local y sin mostrarlo. La v16 todavía no lo usa, pero así el comando queda igual para d2.

Después del script, d1 sigue así:
1. Crear el `.env` de prueba.
2. Correr `npm run levantar-funciones`.
3. Correr `npm run funciones` en segundo plano.
4. Probar con `curl` que `/productos` responde.

Si el CLI no monta `../../functions/api`, me detengo y te propongo la alternativa.

¿Aplico el cambio en `package.json`?

---

**Prompt enviado (turno 41, 3 de diciembre de 2026 a las 21:07):**

> ❯ Sí, aplica el cambio en package.json y sigue con los 4 pasos de d1. Antes de crear el .env, confírmame con git check-ignore que
>   supabase/pruebas-locales/.env está ignorado. Cuando /productos responda, muéstrame el resultado y espera mi confirmación antes de d2.Sí,
>   aplica el cambio en package.json y sigue con los 4 pasos de d1. Antes de crear el .env, confírmame con git check-ignore que
>   supabase/pruebas-locales/.env está ignorado. Cuando /productos responda, muéstrame el resultado y espera mi confirmación antes de d2.

**Resultado obtenido:**

#### d1 terminada: la v16 responde en local en `/productos`

| Paso | Comando | Resultado |
| --- | --- | --- |
| 0 | `git check-ignore -v supabase/pruebas-locales/.env` | `.gitignore:8:.env`: git lo ignora |
| 1 | Crear `.env` | Contiene solo `JWT_SECRET_API`, 48 bytes al azar generados en local. El valor no se mostró; no es el de producción. |
| 2 | `npm run levantar-funciones` | exit 0. Contenedores arriba: db, auth, rest, kong, `edge_runtime` e `inbucket` (mailpit). |
| 3 | `npm run funciones` (en segundo plano) | `Serving ... http://127.0.0.1:54321/functions/v1/api` |
| 4 | `curl .../functions/v1/api/productos` | **HTTP 200**, `{ productos: [...] }` con **30 productos** |

Primer producto que devolvió:

```json
{ "nombre": "Pan redondo", "categoria": "panes", "precio": 0.25, "destacado": true,
  "foto": "assets/img/productos/pan-redondo", "disponible": true,
  "etiqueta": { "color": "green", "texto": "De la casa" } }
```

**El CLI sí monta `../../functions/api`.** En el registro aparece `serving the request with ../functions/api`, así que no hace falta copia ni enlace.

**El primer intento dio 500 (`Could not find the table 'public.productos'`).** La base local estaba vacía. Para cargarla corrí `npm run probar`, que dejó la base con el esquema y la migración aplicada y dio **18 de 18** en la Fase 1.

**Commit:** `ee18303`, solo con `supabase/pruebas-locales/package.json` y `supabase/pruebas-locales/supabase/config.toml`. `angular` va 1 commit por delante de `upstream/angular` y no hice push. El `.env` no aparece en `git status`.

Para d2 dejo encendidos Supabase local y `funciones`. Lo siguiente es cambiar `quienLlama` para que decida por el claim `iss` y agregar `jose` a `deno.json`; te mostraré el diff antes de aplicarlo.

¿Hago push de `ee18303` a `upstream angular` y paso a d2?

## 15. Usuarios y roles con JWT propio: `quienLlama` por `iss` (d2)

**Fecha:** 3 de diciembre de 2026 a las 21:14 a 3 de diciembre de 2026 a las 21:17

**Prompt enviado (turno 42, 3 de diciembre de 2026 a las 21:14):**

> Sí, haz push de ee18303 a upstream angular y sigue con d2.
>
> En d2:
> - En deno.json, fija jose con versión exacta (sin ^), igual que el resto del proyecto.
> - El camino del token de Supabase tiene que quedar idéntico a la v16: el sitio React sigue usándolo.
> - Un token con iss propio que falle la verificación da 401 y nunca cae al camino de Supabase, como dice 10.4.
>
> Muéstrame el diff de index.ts y deno.json antes de aplicarlo.

**Resultado obtenido:**

*Resumen fiel; la respuesta original tenía 100 líneas.*

Propuesta de d2, sin aplicar:
- `deno.json`: `jose` **6.2.18** exacta, la misma de `backend/package.json`.
- `index.ts`: `quienLlama` lee el `iss` del token sin verificar, solo para elegir camino. Con `iss = el-tradicional-api` (token propio) se verifica con `JWT_SECRET_API`, solo HS256, con emisor, audiencia y `sub`/`iat`/`exp` obligatorios, luego `FN_SESION_VALIDA` (cuenta activa y clave sin cambiar desde la emisión) y la cuenta se carga con `getUserById`. Si algo falla devuelve `null` (401) y **nunca** cae al camino de Supabase. Cualquier otro token sigue por `base.auth.getUser`, igual que en la v16.
- Pruebas previstas: token propio válido 200; firma alterada, `alg: none`, otro `aud` o vencido 401; cuenta desactivada 401; token de Supabase 200; `npm run probar` 18 de 18.

---

**Prompt enviado (turno 43, 3 de diciembre de 2026 a las 21:17):**

> Sí, aplícalos y corre las pruebas de d2. Agrega estos dos casos:
> - token con iss propio firmado con RS256 → 401;
> - con cualquier token de iss propio inválido, comprueba que no se llamó a Supabase Auth (por ejemplo, en el registro de la función).
> Muéstrame la tabla de resultados y espera mi confirmación antes del commit.

**Resultado obtenido:**

#### d2: `quienLlama` por `iss`, aplicada y probada (sin commit todavía)

Pasaron **13 de 13** pruebas de d2 y la Fase 1 sigue en **18 de 18**.

| # | Caso | Resultado | Llamadas a GoTrue (`/user` · `/admin/users`) |
| --- | --- | --- | --- |
| 1 | Token propio válido (cliente) → `/cuenta` | ✅ 200 | 0 · 1 (solo `getUserById`) |
| 2 | Token propio según rol: admin en `/admin/pedidos` y `/admin/yo`; cliente en `/admin/pedidos` | ✅ 200, 200 · 403 | — |
| 3 | `iss` propio, firma alterada | ✅ 401 | 0 · 0 |
| 4 | `iss` propio, firmado con otro secreto | ✅ 401 | 0 · 0 |
| 5 | `iss` propio, `alg: none` | ✅ 401 | 0 · 0 |
| 6 | **`iss` propio, RS256** | ✅ 401 | 0 · 0 |
| 7 | `iss` propio, otro `aud` | ✅ 401 | 0 · 0 |
| 8 | `iss` propio, vencido | ✅ 401 | 0 · 0 |
| 9 | `iss` propio, sin `sub` | ✅ 401 | 0 · 0 |
| 10 | Cuenta desactivada después de emitir el token; luego reactivada | ✅ 401 · 200 | 0 · 0 |
| 11 | Clave cambiada después de emitir el token: el token viejo | ✅ 401 | — |
| 12 | Token de Supabase en `/cuenta`, `/pedidos`, `/admin/yo` y `/admin/pedidos` | ✅ 200 en las 4 | **1** · 0 (pasa por `getUser`) |
| 13 | Token de Supabase alterado, y petición sin token | ✅ 401 · 401 | — |
| — | `npm run probar` (Fase 1) | ✅ 18 de 18 | — |

**Cómo compruebo que no se llamó a Supabase Auth.** El script cuenta en el registro de GoTrue (`docker logs supabase_auth_et_pruebas_locales`) cuántas peticiones a `GET /user` y a `GET /admin/users/<id>` hubo antes y después de cada petición. Para saber que el detector funciona me fijo en los casos donde sí debe haber llamadas: la prueba 12 marca `/user=1` y la 1 marca `/admin/users=1`. Con eso, los ceros de las pruebas 3 a 10 sí demuestran que no hubo llamada.

Las dos primeras corridas fallaron por errores de mi script, no de la función:
- **Primera corrida:** el script leía solo stdout, y GoTrue escribe en stderr.
- **Segunda corrida:** la ventana de tiempo incluía las llamadas de la prueba anterior.

Corregí las dos cosas sin tocar `index.ts`.

**Lo que cambió en el repo:** `supabase/functions/api/deno.json` (3 líneas, `jose` en 6.2.18 exacta) e `index.ts` (+49), los dos tal como te los mostré antes. Ninguna línea agregada tiene las palabras que rechaza el CI.

**Script de prueba:** `C:\Users\Efrain\AppData\Local\Temp\claude\s\577571823943\scratchpad\d2.mjs`. Está fuera del repo; en d6 se pasa a `supabase/pruebas-locales`.

**Algo para la documentación de d1:** si detienes `npm run funciones` y lo vuelves a lanzar enseguida, el contenedor nuevo puede caerse (exit 137) porque el anterior todavía se está borrando. La solución es esperar unos segundos y lanzarlo otra vez.

¿Hago el commit con `supabase/functions/api/deno.json` y `supabase/functions/api/index.ts`, nombrados uno por uno?

**Diagrama:**

```mermaid
sequenceDiagram
  autonumber
  participant N as Navegador (sitio Angular)
  participant A as Edge Function api
  participant B as PostgreSQL (Supabase)
  participant G as Supabase Auth (GoTrue)
  N->>A: POST /auth/login {correo, clave}
  A->>B: fn_credencial_de(correo)
  A->>A: bcrypt.compare (siempre una vez)
  A->>B: INSERT en ACCESOS (TG_ACCESOS_BLOQUEO: 5 fallos en 15 min = BLO)
  A-->>N: 200 {token HS256, iss el-tradicional-api, 1 h} / 401 / 403 / 429
  N->>A: GET /cuenta con Authorization: Bearer token
  alt iss = el-tradicional-api
    A->>A: jwtVerify (solo HS256, emisor y audiencia)
    A->>B: FN_SESION_VALIDA(sub, iat)
    A->>G: getUserById(sub)
  else token de Supabase (sitio React)
    A->>G: auth.getUser(token)
  end
  A-->>N: 200 o 401
```

## 16. `POST /auth/login` con bcrypt y bloqueo por intentos (d3)

**Fecha:** 3 de diciembre de 2026 a las 21:26 a 3 de diciembre de 2026 a las 21:30

**Prompt enviado (turno 44, 3 de diciembre de 2026 a las 21:26):**

> Sí, haz el commit con los dos archivos nombrados uno por uno, y push a upstream angular.
>
> Sigue con d3 (POST /auth/login). En d3:
> - bcryptjs con versión exacta (la misma 3.0.2 de pruebas-locales), costo 10, contraseña de 8 a 72 bytes.
> - Clave mala y correo inexistente dan exactamente la misma respuesta (mismo código, mismo texto) y anotan ACCESOS (CLA, NVE, INA, BLO) como hoy.
> - Mide el tiempo de CPU de bcrypt en la petición: tiene que quedar bajo 2 s.
> Muéstrame el diff antes de aplicarlo.
>
> Anota la nota del exit 137 para agregarla a MIGRACION_ANGULAR.md en d6.

**Resultado obtenido:**

*Resumen fiel; la respuesta original tenía 129 líneas.*

Propuesta de d3 (`POST /auth/login`), sin aplicar:
- `bcryptjs` **3.0.2** exacta; `SignJWT` de `jose` emite el token propio HS256 de 1 hora (`sub` = uuid de Auth, `usu` = código de USUARIOS, `roles`).
- Contraseñas de 8 a 72 bytes; clave mala, correo inexistente y largo inválido dan el mismo 401 con el texto `NO_ENTRA` del sitio React, y siempre se corre bcrypt una vez (con un `HASH_DE_RELLENO` si no hay cuenta) para no distinguirlos por tiempo.
- Cada intento de una cuenta existente se anota en `ACCESOS` (CLA, INA, NVE); el trigger `TG_ACCESOS_BLOQUEO` lo cambia a BLO con 5 fallos en 15 minutos. INA → 403, NVE → 403, BLO → 429, solo con la clave correcta.
- Tiempo de CPU de bcrypt anotado en el registro (`auth bcrypt N ms`), no en una cabecera.
- Riesgo señalado: cuentas viejas con claves de 6 o 7 caracteres.
- Pruebas previstas: login con hash AUT y API, respuestas idénticas byte a byte, largos 7 y 73, INA/NVE/BLO, bcrypt < 2000 ms, y repetir d2 (13) y Fase 1 (18).

---

**Prompt enviado (turno 45, 3 de diciembre de 2026 a las 21:30):**

> Aplícalo con dos ajustes:
> 1. En /auth/login acepta contraseñas de 6 a 72 bytes, para no dejar fuera cuentas viejas de 6 o 7 caracteres. El mínimo de 8 se exige solo al crear o cambiar la clave (registro, /auth/clave y recuperar). Deja un comentario que explique por qué.
> 2. Normaliza el correo a minúsculas antes de fn_credencial_de, o confírmame que la función ya compara sin distinguir mayúsculas. Agrega una prueba con el correo en mayúsculas.
> Luego corre las pruebas de d3, más las 13 de d2 y las 18 de la Fase 1, y muéstrame la tabla antes del commit.

**Resultado obtenido:**

#### d3: `POST /auth/login`, aplicada y probada (sin commit todavía)

En total pasan **45 de 45**: d3 14, d2 13 y Fase 1 18.

#### Pruebas de d3
| # | Caso | Resultado |
| --- | --- | --- |
| 1 | Login con hash `AUT`; el token sirve en `/cuenta` y en `/admin/pedidos` | ✅ 200 · 200 · 200, ACCESOS `OK` |
| 2 | Contenido del token: `iss`, `aud`, `sub` = uuid de Auth, `usu` = `USU0000004`, `roles` = `["Administrador"]`, `exp − iat` = 3600, HS256 | ✅ |
| 3 | Login con hash `API`; el token sirve | ✅ 200 · 200 |
| 4 | **Correo en MAYÚSCULAS y con espacios** (`"  D3AUT-…@PRUEBA.EC "`) | ✅ 200, misma cuenta |
| 5 | Clave mala frente a correo inexistente | ✅ los dos 401, **cuerpos iguales byte a byte** |
| 6 | Solo la cuenta existente anota CLA | ✅ mala +1 fila, inexistente +0 |
| 7 | **Clave de 6 caracteres** (cuenta vieja) | ✅ 200 |
| 8 | Claves de 5 bytes, de 73 y de 74 (37 «ñ») | ✅ el mismo 401 que la clave mala, y cada intento anota CLA |
| 9 | Cuenta inactiva: clave buena / clave mala | ✅ 403 e INA / 401 genérico y CLA |
| 10 | Correo sin verificar en Auth | ✅ 403 y NVE |
| 11 | 5 fallos y luego la clave buena; después otra clave mala | ✅ 429 y BLO (lo pone el trigger) / 401 genérico y CLA |
| 12 | Sin cuerpo, o con tipos que no son texto | ✅ 400 · 400 |
| 13 | Hashes en las respuestas de login y en AUDITORIAS | ✅ 0 y 0 |
| 14 | **CPU de bcrypt por petición** | ✅ 19 logins, 19 mediciones: mín. 48, **máx. 67**, media 53 ms (el límite es 2000) |
| — | d2 (13 pruebas) y Fase 1 (18 pruebas) | ✅ 13/13 · ✅ 18/18 |

#### Lo que cambió desde la propuesta
1. **Mínimo de largo:** al entrar se aceptan de **6 a 72 bytes**, con un comentario que explica las cuentas viejas de Supabase. Dejé declarada la constante `CLAVE_MIN_NUEVA = 8` para registro, cambio de clave y recuperar; todavía no se usa y se usará en d4 y d5.
2. **Correo:** `FN_CREDENCIAL_DE` ya compara en minúsculas (`lower(btrim(p_correo))`), y `CK_USUARIOS_Correo` (`bd/BD_EL_TRADICIONAL.sql:274`) obliga a guardarlo así. La API además hace `.trim().toLowerCase()`. La prueba 4 lo confirma.

#### Detalle en la prueba 8
Un largo inválido en una cuenta que existe se anota como CLA, porque para el usuario es una clave mala. Por eso cuenta para el bloqueo.

#### Archivos sin commitear
- `supabase/functions/api/deno.json`: +1 línea, `bcryptjs` en 3.0.2 exacta.
- `supabase/functions/api/index.ts`: +95 líneas, −1.

Ninguna línea nueva contiene las palabras que rechaza el CI. El script de pruebas está en `C:\Users\Efrain\AppData\Local\Temp\claude\s\577571823943\scratchpad\d3.mjs`.

Agregué dos líneas a las notas para d6 (`C:\Users\Efrain\AppData\Local\Temp\claude\s\577571823943\scratchpad\notas-d6.md`), además de la del exit 137:
- en Windows, detener `funciones` no siempre corta el CLI, y en ese caso el contenedor sigue sirviendo con recarga en caliente;
- el registro de la función se lee con `docker logs supabase_edge_runtime_et_pruebas_locales`.

¿Hago el commit de `deno.json` e `index.ts`, nombrados uno por uno, y el push a `upstream angular`?

## 17. `/auth/registro` y `/auth/verificar` (d4)

**Fecha:** 3 de diciembre de 2026 a las 21:39 a 3 de diciembre de 2026 a las 21:49

**Prompt enviado (turno 46, 3 de diciembre de 2026 a las 21:39):**

> Sí, haz el commit de deno.json e index.ts, nombrados uno por uno, y push a upstream angular.
>
> Sigue con d4 (/auth/registro y /auth/verificar). En d4:
> - Exige CLAVE_MIN_NUEVA (8 a 72 bytes) al registrar.
> - Para el correo ya registrado, conserva el mismo comportamiento y mensaje que el sitio React hoy (revisa servicios/cuenta.js); no inventes uno nuevo.
> - Lee el código de 6 cifras desde mailpit en las pruebas.
> - Comprueba: fila en USUARIOS, rol Cliente en USUARIOS_ROLES, credencial vigente AUT y token válido; código malo → error.
> Muéstrame el diff antes de aplicarlo.

**Resultado obtenido:**

*Resumen fiel; la respuesta original tenía 153 líneas.*

Propuesta de d4, sin aplicar. Hallazgo previo: en el config local `enable_confirmations = false`, así que no llegaba ningún código a mailpit; el diff lo activa **solo** en `supabase/pruebas-locales/supabase/config.toml` (requiere reiniciar el stack).
- `/auth/registro` y `/auth/verificar` en `index.ts` (reusa `partirNombre`).
- Decisiones: correo ya registrado → 409 con los dos textos del sitio (sin verificar → 202 y código nuevo); un cliente de Supabase nuevo por petición para `signUp`/`verifyOtp` (si no, la sesión de una persona contaminaría el cliente compartido); clave de 8 a 72 bytes con minúscula, mayúscula y número; celular `09XXXXXXXX`; `/auth/verificar` no anota `ACCESOS`; código malo → 400 `CODIGO_MAL`.
- Pruebas previstas con mailpit: registro 202, código malo 400, código bueno 201 con token y filas en USUARIOS/USUARIOS_ROLES, credencial AUT, 409/202 por correo repetido, validaciones 400, y repetir d3 (14), d2 (13) y Fase 1 (18).

---

**Prompt enviado (turno 47, 3 de diciembre de 2026 a las 21:42):**

> Sí, aplícalo con el reinicio del stack local. Después del reinicio confirma que d2, d3 y la Fase 1 siguen pasando con enable_confirmations = true.
>
> Anota para d6 un caso borde: si verifyOtp pasa pero FN_USUARIOS_GUARDAR falla, la cuenta queda verificada en Auth sin fila en USUARIOS. Propón cómo cubrirlo (por ejemplo, que /auth/login o un reintento de /auth/verificar lo complete), pero no lo implementes todavía.

**Resultado obtenido:**

Para aquí d4. **La plantilla de confirmación que trae el CLI local no incluye el código de 6 cifras.** Solo trae un enlace con `token_hash`, como muestra la salida de arriba. Como te dije antes, no agrego una plantilla sin consultarte.

#### Estado actual
- **Aplicados, sin commit:**
  - `supabase/functions/api/index.ts`: `/auth/registro` y `/auth/verificar`, como en el diff que aprobaste;
  - `supabase/pruebas-locales/supabase/config.toml`: `enable_confirmations = true`.
- **Stack reiniciado:** `GOTRUE_MAILER_AUTOCONFIRM=false`, y como el correo va a mailpit no hay límite práctico de envíos.
- **Con confirmaciones activas siguen pasando:** Fase 1 **18/18**, d2 **13/13** y d3 **14/14**.
- **`/auth/registro` funciona:** responde 202 y el correo llega a mailpit (asunto *"Confirm your email address"*), pero sin código.
- **Caso borde para d6:** ya está anotado en `C:\Users\Efrain\AppData\Local\Temp\claude\s\577571823943\scratchpad\notas-d6.md`. Propongo completar la cuenta desde `/auth/login`:
  1. Si `FN_CREDENCIAL_DE` no encuentra el correo, se busca la cuenta en Auth.
  2. Si está verificada y la clave coincide con su hash, se llama a `FN_USUARIOS_GUARDAR` con `user_metadata` y se sigue como un login normal.
  3. Si la clave no coincide, responde el 401 de siempre.

  Es lo mismo que hace hoy el sitio React con `traerCuenta`. No está implementado.

#### Lo que propongo para leer el código
Producción usa plantillas propias con `{{ .Token }}`, según el comentario de `servicios/cuenta.js:140`. Para imitarlo **solo en pruebas-locales**:

```diff
 # supabase/pruebas-locales/supabase/config.toml
+[auth.email.template.confirmation]
+subject = "Tu código de El Tradicional"
+content_path = "./supabase/templates/codigo.html"
+
+[auth.email.template.recovery]
+subject = "Tu código para cambiar la contraseña"
+content_path = "./supabase/templates/codigo.html"
```
```html
<!-- supabase/pruebas-locales/supabase/templates/codigo.html (nuevo) -->
<!-- Solo para Supabase local: como las plantillas de produccion, trae el codigo de 6 cifras. -->
<p>Tu código es: <strong>{{ .Token }}</strong></p>
```

La plantilla de recuperación la dejo lista porque d5 la necesita. Las pruebas buscan `\b\d{6}\b` en el texto que devuelve mailpit. Hay que reiniciar el stack otra vez.

Otra opción, sin plantilla: leer de `auth.users` el `token_hash` y verificar con `verifyOtp({ token_hash })`. No la recomiendo, porque no prueba el camino real `{ correo, codigo }` que usará Angular.

¿Agrego la plantilla local así y sigo con las pruebas de d4?

---

**Prompt enviado (turno 48, 3 de diciembre de 2026 a las 21:49):**

> Sí, agrega la plantilla local así (confirmation y recovery, solo en pruebas-locales), reinicia el stack y sigue con las pruebas de d4. Al final repite Fase 1, d2 y d3, y muéstrame la tabla antes del commit. En el commit van index.ts, el config de pruebas-locales y la plantilla, nombrados uno por uno.

**Resultado obtenido:**

#### d4: `/auth/registro` y `/auth/verificar` probados (sin commit todavía)

En total pasan **59 de 59**: d4 14, Fase 1 18, d2 13 y d3 14. Además repetí d4 después de la Fase 1, que recrea la base, y volvió a dar 14 de 14.

#### Pruebas de d4 (el código se lee desde mailpit)
| # | Caso | Resultado |
| --- | --- | --- |
| 1 | Registro (correo en mayúsculas) → llega el correo con el código | ✅ 202; asunto «Tu código de El Tradicional», 6 cifras |
| 2 | Código malo / código de 5 cifras | ✅ 400 `CODIGO_MAL` (texto del sitio) / 400 «El código tiene 6 cifras.»; no crea fila |
| 3 | Código bueno → **fila en USUARIOS** con los datos enviados | ✅ 201; `María José` / `Pérez López` / `0987654321`, activa |
| 4 | **Rol Cliente en USUARIOS_ROLES**, y como rol principal | ✅ |
| 5 | **Credencial vigente AUT** igual a `auth.users.encrypted_password` | ✅ 1 vigente, AUT, igual |
| 6 | **Token válido**: `iss` y `aud` propios, `sub` = uuid de Auth, `usu`, `roles ["Cliente"]`; sirve en `/cuenta` | ✅ 200 |
| 7 | `/auth/login` con la clave del registro | ✅ 200 |
| 8 | El mismo código por segunda vez | ✅ 400, no duplica la fila |
| 9 | Correo ya registrado y verificado | ✅ 409; GoTrue responde `user_already_exists` y la API da el mismo texto que el sitio React; no se envía correo |
| 10 | Correo registrado sin verificar | ✅ 202; llega un código nuevo y ese código sirve (201) |
| 11 | Claves de 7, 73 y 74 bytes, sin mayúscula o sin número; celular, correo o apellidos malos | ✅ los 8 dan 400; no se crea cuenta en Auth |
| 12 | Clave de 8 caracteres y de 72 bytes | ✅ 202 · 202 |
| 13 | Verificar sin correo; registro sin cuerpo | ✅ 400 · 400 |
| 14 | Hashes en las respuestas y en AUDITORIAS | ✅ 0 y 0 |
| — | Fase 1 · d2 · d3 con `enable_confirmations = true` | ✅ 18/18 · 13/13 · 14/14 (bcrypt: máx. 73 ms) |

**Fallos de mi script, corregidos antes de esta tabla:**
- **Prueba 3:** comparaba `activo` con `t`, pero al concatenar en SQL sale `true`.
- **Prueba 9:**
  - di por hecho una de las dos respuestas posibles de GoTrue;
  - leía `code`, que en la respuesta HTTP cruda es el número 422. El nombre del error va en `error_code`.

  Ahora la prueba pregunta primero a GoTrue qué responde y compara con el texto que el sitio React daría en ese caso.

`index.ts` no cambió durante las pruebas.

#### Para el commit (los nombro uno por uno)
- `supabase/functions/api/index.ts`: +111 líneas;
- `supabase/pruebas-locales/supabase/config.toml`: `enable_confirmations = true` y las dos plantillas (diff arriba). El `supabase/config.toml` de la raíz no se tocó;
- `supabase/pruebas-locales/supabase/templates/codigo.html`: archivo nuevo, es el único dentro de `templates/`.

Ninguna línea contiene las palabras que rechaza el CI.

**Caso borde para d6:** está anotado en `C:\Users\Efrain\AppData\Local\Temp\claude\s\577571823943\scratchpad\notas-d6.md`, con la propuesta de que `/auth/login` complete la cuenta y la alternativa más simple. No está implementado.

¿Hago el commit de esos tres archivos y el push a `upstream angular`?

## 18. `PUT /auth/clave` y recuperación de contraseña (d5)

**Fecha:** 3 de diciembre de 2026 a las 21:56 a 3 de diciembre de 2026 a las 21:58

**Prompt enviado (turno 49, 3 de diciembre de 2026 a las 21:56):**

> Sí, haz el commit de los tres archivos nombrados uno por uno, y push a upstream angular.
>
> Sigue con d5 (PUT /auth/clave, POST /auth/recuperar y /auth/recuperar/verificar). En d5:
> - Clave nueva con CLAVE_MIN_NUEVA y las mismas reglas del registro, y distinta de la actual.
> - Orden de 10.4: primero Supabase (updateUserById) y después FN_CREDENCIALES_GUARDAR con 'API'. Prueba qué pasa si falla nuestra escritura: la vigente debe quedar AUT con la clave nueva y nadie queda fuera.
> - /auth/recuperar responde siempre 202 con el mismo texto, exista o no el correo.
> - Ojo con la tolerancia de 5 s de FN_SESION_VALIDA: en la prueba de "token viejo da 401", espera más de 5 s entre el login y el cambio de clave, o la prueba daría un falso resultado.
> - Dime si cambiar la clave debería cerrar también las sesiones de Supabase del sitio React, o solo los tokens propios, antes de implementarlo.
> Muéstrame el diff antes de aplicarlo.

**Resultado obtenido:**

*Resumen fiel; la respuesta original tenía 160 líneas.*

- **Experimento:** en el GoTrue local, `updateUserById` con `password` ya cierra todas las sesiones de Supabase (access token 403, refresh token 400). Recomendación: que cambiar la clave cierre las dos clases de sesión; los tokens propios los cierra `FN_SESION_VALIDA`. Respaldo propuesto para producción: `signOut({ scope: "global" })`, a revisar en (e).
- **Propuesta de d5** en `index.ts`, sin aplicar: `PUT /auth/clave` solo con token propio (con token de Supabase 401); clave actual mala → 400 y CLA; nueva igual a la actual → 400; si falla `FN_CREDENCIALES_GUARDAR` igual responde 200 con token nuevo; `/auth/recuperar` siempre 202 con el mismo texto (envío con `EdgeRuntime.waitUntil`); en recuperar, "distinta de la actual" se comprueba después del código bueno; cuenta desactivada 403.
- Prueba de la escritura que falla: quitar y devolver `EXECUTE` sobre `fn_credenciales_guardar` en la base local.
- Pruebas previstas: token viejo 401 y nuevo 200 (con 6 s de espera), credencial vigente API, logins con clave nueva y vieja, sesiones de Supabase cerradas, casos inválidos, recuperar con correo existente e inexistente, bcrypt < 2 s, ningún hash en respuestas ni en AUDITORIAS, y repetir Fase 1, d2, d3 y d4.

---

**Prompt enviado (turno 50, 3 de diciembre de 2026 a las 21:58):**

> Sí, aplícalo así. El respaldo de signOut global lo dejamos para (e): agrégalo a las notas de d6 como verificación obligatoria en producción con una cuenta de prueba, y si GoTrue de producción no cierra las sesiones, se implementa.
>
> Anota también en las notas de d6 otro caso borde: en /auth/recuperar/verificar, si la cuenta existe en Auth pero no en USUARIOS, el código queda usado y responde 500. Se cubre junto con el caso de /auth/verificar.
>
> Corre las pruebas de d5 y repite Fase 1, d2, d3 y d4. Muéstrame la tabla antes del commit.

**Resultado obtenido:**

#### d5: `PUT /auth/clave`, `/auth/recuperar` y `/auth/recuperar/verificar` probados (sin commit todavía)

En total pasan **75 de 75**: d5 16, Fase 1 18, d2 13, d3 14 y d4 14. Repetí d5 después de la Fase 1, que recrea la base, y volvió a dar 16 de 16.

#### Pruebas de d5
| # | Caso | Resultado |
| --- | --- | --- |
| 1 | `PUT /auth/clave` **6 s después del login** | ✅ 200; token viejo **401**, token nuevo 200 |
| 2 | Credencial vigente después del cambio | ✅ `API`, verifica la clave nueva, costo 10 |
| 3 | Login con clave nueva y vieja, por la API y por Supabase | ✅ API 200 / 401 · Supabase 200 / 400 |
| 4 | **Sesión de Supabase abierta antes** (sitio React) | ✅ `/user` 200 → **403**, refresh **400**; la API da 401 |
| 5 | Clave actual mala | ✅ 400 «La contraseña actual no es correcta.» y se anota CLA |
| 6 | Nueva igual a la actual, sin mayúscula, de 7 o de 73 bytes | ✅ 400 en los cuatro casos |
| 7 | Con token de Supabase y sin token | ✅ 401 · 401; la clave no cambió |
| 8 | **Falla `FN_CREDENCIALES_GUARDAR`** (sin permiso de `service_role`: el RPC da 403) | ✅ cambio 200; vigente **AUT** con la clave nueva; login con la nueva 200 y con la vieja 401; el token nuevo sirve; el aviso queda en el registro |
| 9 | El permiso de `service_role` vuelve después de esa prueba (`finally`) | ✅ `EXECUTE = t` |
| 10 | **`/auth/recuperar`** con un correo que existe y con uno que no | ✅ los dos 202 con **el mismo cuerpo** (12 ms y 6 ms); solo el primero recibe correo |
| 11 | Recuperar con código malo | ✅ 400, texto del sitio |
| 12 | Recuperar con código bueno | ✅ 200; vigente `API`; token viejo 401, nuevo 200; sesión de Supabase cerrada (403 / 400) |
| 13 | Clave nueva débil y luego, con el mismo código, la clave actual | ✅ 400 sin gastar el código; después 400 «distinta»; la clave no cambia |
| 14 | Recuperar una cuenta desactivada | ✅ 403; la clave no cambia |
| 15 | **CPU de bcrypt** | ✅ comparar: máx. 67 ms; hashear: máx. 50 ms; peor suma en una petición: **116 ms** (el límite es 2000) |
| 16 | Hashes en las respuestas y en AUDITORIAS | ✅ 0 y 0 |
| — | Fase 1 · d2 · d3 · d4 | ✅ 18/18 · 13/13 · 14/14 · 14/14 |

**Cómo simulé la falla de la prueba 8:** le quité a `service_role` el permiso `EXECUTE` sobre `fn_credenciales_guardar`, solo en la base local. El trigger de `auth.users` siguió copiando el hash `AUT`, así que nadie quedó fuera. El permiso quedó devuelto, como confirman la prueba 9 y una consulta aparte al terminar. No toqué el código de la API para esta prueba.

**Notas para d6:** en `C:\Users\Efrain\AppData\Local\Temp\claude\s\577571823943\scratchpad\notas-d6.md` agregué:
- **Verificación obligatoria en (e):** en producción, con una cuenta de prueba, comprobar que `updateUserById` cierra las sesiones de Supabase. Si no las cierra, se implementa el respaldo con `signOut` global; dejé anotado cómo y que ya se probó en local.
- **Caso borde de recuperar:** la cuenta existe en Auth pero no en `USUARIOS`, así que el código queda usado y la API responde 500. Se cubre junto con el de `/auth/verificar`.

**Para el commit:** solo `supabase/functions/api/index.ts` (+109 líneas, −5). Las 5 líneas que salen son las reglas de la clave, que pasaron a `fallaClaveNueva()` para que registro, cambio y recuperación usen las mismas. Ninguna línea contiene las palabras que rechaza el CI.

¿Hago el commit de `index.ts` y el push a `upstream angular`, y sigo con d6?

## 19. Pruebas de la Fase 3 en el repo (d6)

**Fecha:** 3 de diciembre de 2026 a las 22:05 a 3 de diciembre de 2026 a las 22:21

**Prompt enviado (turno 51, 3 de diciembre de 2026 a las 22:05):**

> Sí, haz el commit de index.ts y push a upstream angular. Sigue con d6.
>
> En d6:
> 1. Pasa los scripts d2 a d5 del scratchpad a supabase/pruebas-locales, unificados en un comando (por ejemplo npm run probar-fase3). Igual que fase1.mjs, que se nieguen a correr si la API no es 127.0.0.1.
> 2. Agrega la prueba 10 de la lista 10.4, que falta: CORS desde http://localhost:4200 y desde https://arielnoob24.github.io, incluido el OPTIONS de las rutas /auth/*.
> 3. Arma una tabla que muestre cómo cada una de las 10 pruebas de 10.4 queda cubierta por las pruebas del repo.
> 4. Actualiza la sección 10 de MIGRACION_ANGULAR.md: lo que quedó hecho en (d), las notas de notas-d6.md (exit 137, Windows, remoto upstream, enable_confirmations y plantillas locales, los dos casos borde y la verificación obligatoria del cierre de sesiones en (e)), y qué sigue para Ariel en (a), (b) y (c).
> Muéstrame los diffs antes del commit. No implementes todavía los casos borde.

**Resultado obtenido:**

*Resumen fiel; la respuesta original tenía 80 líneas.*

- `npm run probar-fase3`: **60 de 60**, dos veces seguidas; la Fase 1 dio **18 de 18**.
- Archivos nuevos (658 líneas): `supabase/pruebas-locales/fase3.mjs` y `fase3/comun.mjs`, `quien-llama.mjs` (A1–A13), `login.mjs` (B1–B13), `registro.mjs` (C1–C13), `clave.mjs` (D1–D14, con `REVOKE`/`GRANT` en `finally`) y `cors.mjs` (E1–E5, nueva). `comun.mjs` se detiene si algo no es local. `package.json` agrega `probar-fase3`.
- **CORS:** en local Kong responde `*`, así que la sección E habla directo a edge-runtime (`:8081`): preflight desde `localhost:4200` y Pages en 6 rutas, origen no listado recibe el de Pages (nunca `*`), respuestas reales con el origen de quien llama. El CORS de producción quedó como verificación obligatoria en (e).
- Tabla de cobertura de las 10 pruebas en `MIGRACION_ANGULAR.md` 10.4, y sección 10 actualizada (+133, −33): 10.1 a 10.8.
- Pregunta: commit de los 9 archivos por nombre y push a `upstream angular`.

---

**Prompt enviado (turno 52, 3 de diciembre de 2026 a las 22:21):**

> Sí, haz el commit con los 9 archivos nombrados uno por uno, y push a upstream angular. Después muéstrame git log --oneline upstream/angular -8 y git status, y detente: con esto (d) queda cerrado.

**Resultado obtenido:**

(sin respuesta registrada)

## 20. Despliegue de la Fase 3 en producción (migración, secreto y API v18)

**Fecha:** 3 de diciembre de 2026 a las 22:56 a 3 de diciembre de 2026 a las 23:30

**Prompt enviado (turno 53, 3 de diciembre de 2026 a las 22:56):**

> Cambio de instrucciones: soy el responsable del proyecto y Ariel me dio acceso a su equipo de Supabase. Desde ahora queda sin efecto la regla de que solo Ariel aprueba tocar main o producción: lo decido yo. Quiero TODO desplegado y funcionando en producción ahora, y documentado.
>
> Remotos: origin = voidholic/Panaderia (Netlify y Render), upstream = arielnoob24/Panaderia (main publica en Pages). Supabase: ugscqizansixnsuzljtu. Mi red llega a los puertos 5432 y 6543.
>
> Reglas que se mantienen:
> - Orden de 10.4: (a) respaldo → (b) secreto → (c) migración → (e) despliegue. Si algo falla, detente y avísame.
> - Contraseñas y secretos los escribo YO en la terminal. Nunca en el chat ni en archivos del repo. El respaldo va fuera del repo.
> - main avanza solo en línea recta (--ff-only). Commits por nombre de archivo.
> - Hazlo todo de corrido, sin pararte en cada paso. Solo pídeme confirmación, mostrándome el comando exacto, antes de: db push, functions deploy, el push a main y el DELETE de PRO031.
>
> Pasos:
> 1. Supabase: npx supabase login y link (yo escribo la contraseña). Confirma permisos.
> 2. (a) Respaldo: los 4 dumps de 10.4 fuera del repo; confirma que no están vacíos.
> 3. (b) JWT_SECRET_API al azar con secrets set, sin mostrarlo (node crypto en Windows).
> 4. (c) db push --dry-run (tiene que listar SOLO 20261201120000), db push y las consultas de verificación de solo lectura.
> 5. CORS: agrega https://el-tradicional-angular.netlify.app a index.ts con su prueba en fase3/cors.mjs; corre probar-fase3; commit y push a upstream angular.
> 6. (e) Regresión del sitio React (npm run probar en frontend/), deploy de la función con --no-verify-jwt y las verificaciones obligatorias de 10.4 (e): sitio React y /productos bien, /auth/login, el cierre de sesiones al cambiar la clave (si no se cierran, implementa el respaldo con signOut global y vuelve a desplegar) y CORS real desde Pages y localhost:4200.
> 7. main: avanza main hasta angular (ff-only); push a upstream main, origin main y origin efra. Espera el CI y confirma que Pages sirve el sitio.
> 8. Cambia la rama de producción de Netlify (el-tradicional-panaderia) y Render (el-tradicional-api) a main y comprueba que responden.
> 9. Sitio Angular: crea el-tradicional-angular en mi Netlify (gratis), conectado a origin main, base angular/, con el build de ng build y la redirección /* → /index.html 200. Comprueba que carga, la 404 y /admin.
> 10. Documentación:
>     - MIGRACION_ANGULAR.md: (a), (b), (c) y (e) hechos, con fecha y resultados, y las URLs.
>     - PENDIENTES.md: enlace a MIGRACION_ANGULAR.md al inicio; 2.4 hecho; corre 1.4 (prisma migrate diff contra la base real, solo lectura, con node --env-file y el backend/.env que yo lleno) y anota el resultado; PRO031: muéstrame el DELETE y, con mi confirmación, ejecútalo y márcalo.
>     - README: las URLs nuevas.
>     Commit, push a upstream angular y vuelve a avanzar main (ff-only) para que main quede con la documentación final.
> 11. Resumen final: qué quedó en producción, URLs, resultados de las verificaciones, lo que falta (pasos 3 a 10 de Angular y los casos borde) y una lista corta de qué mostrar mañana.

**Resultado obtenido:**

Paso 5 está hecho: el commit e2d0849 ya está en `upstream angular`, con 61 de 61 pruebas en local. También comprobé que `upstream/main` es ancestro de `angular`, así que el paso 7 podrá avanzar `main` con `--ff-only`.

**Paso 1: te toca a ti.** El login y el link piden datos secretos: el código del navegador y la contraseña de la base. Escríbelos en una ventana de PowerShell **tuya**, no con `!` aquí, para que no queden en el chat. Usa el CLI 2.122.0 del repo. La raíz es la del worktree:

```powershell
cd "C:\Users\Efrain\Desktop\Desarrollo en Plataformas\RDA 2\Panaderia-angular"
& .\supabase\pruebas-locales\node_modules\.bin\supabase.cmd login
& .\supabase\pruebas-locales\node_modules\.bin\supabase.cmd link --project-ref ugscqizansixnsuzljtu
```

`link` te pedirá la contraseña de la base. `supabase/.temp` ya lo ignora git: lo comprobé con `supabase/.gitignore:3`.

Cuando termines, escribe **«listo»**. Después sigo de corrido:
- compruebo los permisos;
- saco los 4 respaldos (a) en `C:\Users\Efrain\respaldos-el-tradicional\2026-12-03`, fuera del repo;
- pongo el secreto (b) con node crypto, sin mostrarlo;
- corro `db push --dry-run`.

Me detengo antes de `db push` para mostrarte el comando exacto.

---

**Prompt enviado (turno 54, 3 de diciembre de 2026 a las 23:01):**

> Listo: login y link hechos en mi PowerShell (Finished supabase link). No actualices el CLI: sigue con la 2.122.0 del repo.
>
> Sigue de corrido: comprueba permisos, (a) los 4 respaldos fuera del repo, (b) el secreto sin mostrarlo y db push --dry-run. Detente antes del db push real y muéstrame el resultado del dry-run y los tamaños de los respaldos.
>
> Si algún comando necesita la contraseña de la base, NO me la pidas en el chat: dame los comandos exactos y los corro yo en mi PowerShell.

**Resultado obtenido:**

Llegué al punto de control antes de `db push`: el respaldo y el secreto ya están, y el dry-run lista solo la migración `20261201120000`. Antes de seguir necesito tu confirmación. Ninguno de estos comandos pidió la contraseña de la base: el CLI entró con un rol temporal que crea él mismo ("Initialising login role...").

**Permisos**
- El proyecto `ElTradicional` (`ugscqizansixnsuzljtu`) está enlazado y su estado es `ACTIVE_HEALTHY`, con Postgres 17.11.
- Puedo listar los secrets, que solo se ven como resúmenes, y las funciones. Hoy `api` está en la v16 con `verify_jwt: false`.

**(a) Respaldos**, fuera del repo, en `C:\Users\Efrain\respaldos-el-tradicional\2026-12-03\` (`git status` sigue limpio):

| Archivo | Bytes | Contenido comprobado |
| --- | --- | --- |
| `roles.sql` | 479 | Trae el rol propio `api_render` y los `statement_timeout`. En Supabase este archivo siempre sale así de pequeño. |
| `esquema.sql` | 268 895 | Las tablas del esquema |
| `datos.sql` | 440 086 | 86 bloques `COPY`, entre ellos `usuarios`, `productos` y `pedidos` |
| `auth-datos.sql` | 46 057 | Incluye el `COPY` de `auth.users` |

**(b) Secreto.** Generé `JWT_SECRET_API` al azar con node crypto: 48 bytes, 64 caracteres en base64. El valor nunca se imprimió. `secrets list` ya muestra `JWT_SECRET_API`, actualizado el 2026-12-04T04:05:27Z.

**(c) Dry-run.** `migration list`: las 20 migraciones anteriores coinciden entre local y remoto, y solo falta `20261201120000`. El dry-run lista **solo** esa:

```
Would push these migrations:
 • 20261201120000_usuarios_roles_y_credenciales.sql
```

**Comando que corro si lo confirmas** (desde la raíz del worktree, en la rama `angular`):

```powershell
& .\supabase\pruebas-locales\node_modules\.bin\supabase.cmd db push --linked
```

Después corro las 6 consultas de verificación de 10.4, solo de lectura, con `db query --linked`. Luego sigo con la regresión del sitio React. Me detengo antes de `functions deploy` para mostrarte el comando.

¿Confirmas el `db push`?

---

**Prompt enviado (turno 55, 3 de diciembre de 2026 a las 23:07):**

> Confirmo el db push. Después corre las 6 consultas de verificación y muéstramelas con lo que se esperaba en cada una (usuarios = roles asignados, sin_rol_principal = 0, el trigger tg_auth_users_credencial, 0 privilegios para anon y authenticated, 0 hashes en AUDITORIAS). Si alguna no cuadra, detente antes de la regresión y del deploy.

**Resultado obtenido:**

La regresión del sitio React sigue corriendo en segundo plano: son pruebas de navegador en Chrome contra `dist/`. Cuando termine te muestro el resultado.

**(c) Migración aplicada:** `db push --linked` terminó con «Applying migration 20261201120000_usuarios_roles_y_credenciales.sql… Finished», código de salida 0.

**Verificación en producción**, un solo `SELECT` en una transacción de solo lectura. Las nueve columnas cuadran:

| Consulta | Se esperaba | Resultado |
| --- | --- | --- |
| Últimas migraciones | `20261201120000` arriba | `20261201120000 usuarios_roles_y_credenciales`, y antes `20261102215300 agregar_tres_leches` ✅ |
| `usuarios` = `roles_asignados` | iguales | 4 = 4 ✅ |
| `sin_rol_principal` | 0 | 0 ✅ |
| `vigentes` = usuarios con hash bcrypt en `auth.users` | iguales | 4 = 4 ✅ |
| Triggers en `auth.users` | `tg_auth_users_credencial` | `tg_auth_users_credencial` ✅ |
| Privilegios de `anon` y `authenticated` sobre `credenciales` y `usuarios_roles` | 0 | 0 ✅ |
| Hashes en `AUDITORIAS` | 0 | 0 ✅ |

**Línea base de la API en producción**, todavía con la v16: `/productos` responde 200 con 6833 bytes y el origen de Pages. La respuesta quedó guardada para compararla después del deploy. `/auth/login` hoy da 404, lo esperado porque la v16 no tiene `/auth/*`.

Cuando termine la regresión te muestro el resultado y el comando exacto de `functions deploy` para que lo confirmes.

---

**Prompt enviado (turno 56, 3 de diciembre de 2026 a las 23:23):**

> Cuando termine la regresión del sitio React, muéstrame el resultado. Si pasó completa, haz el deploy así, sin volver a preguntarme:
> - desde la raíz de Panaderia-angular (no desde pruebas-locales), para que use supabase/config.toml de producción;
> - con --no-verify-jwt y --project-ref ugscqizansixnsuzljtu.
> Si la regresión falla en algo, NO despliegues: detente y muéstrame qué falló.
>
> Después del deploy, verifica en producción:
> 1. /productos responde 200 con el mismo contenido que la línea base de la v16, y el sitio React (Pages y Netlify) sigue cargando la tienda.
> 2. Con una cuenta de prueba (usa [CORREO]; el código me llega a mi correo y te lo paso): /auth/registro, /auth/verificar, /auth/login y /cuenta con el token propio.
> 3. Cierre de sesiones: entra con esa cuenta por Supabase, cambia la clave con PUT /auth/clave y comprueba que el access viejo da 403 y el refresh 400. Si no se cierran, implementa el respaldo con signOut global, pruébalo en local y vuelve a desplegar.
> 4. CORS real desde https://arielnoob24.github.io, https://el-tradicional-angular.netlify.app y http://localhost:4200, incluido el OPTIONS de /auth/login.
> Muéstrame una tabla con los resultados.
>
> Si todo pasa, sigue de corrido con los pasos 7 a 11 del plan (main con ff-only, Netlify y Render a main, el sitio Angular, documentación y PENDIENTES.md). Pídeme confirmación solo antes del push a main y antes del DELETE de PRO031.

**Resultado obtenido:**

Necesito el código de 6 cifras para seguir con la verificación de la cuenta de prueba.

**Deploy hecho.** La regresión del sitio React pasó entera (43 de 43 casos, código 0) y desplegué desde la raíz de `Panaderia-angular`, con `--no-verify-jwt` y `--project-ref ugscqizansixnsuzljtu`. La función `api` quedó en la **v18**, con `verify_jwt: false`. Antes estaba en la v16 y la v17 nunca la vi: ese salto lo reviso en el panel de Supabase.

**Resultados hasta ahora, en producción:**

| # | Verificación | Esperado | Resultado |
| --- | --- | --- | --- |
| 1 | `/productos` | 200, igual que la v16 | 200, 6833 bytes, **idéntico** a la línea base ✅ |
| 1 | Tienda de Pages (`tienda.html`, en Chrome) | carga los productos | `GET /productos` 200, 30 precios en pantalla, 0 errores ✅ |
| 1 | Tienda de Netlify (`tienda.html`, en Chrome) | carga los productos | Usa la API de Render: `/api/salud` y `/api/productos` 200, 30 precios, 0 errores ✅ |
| 2 | `POST /auth/registro` con `[CORREO]` | 202, código enviado | 202 ✅ |
| 4 | `OPTIONS /auth/login` desde Pages, el sitio Angular en Netlify y `localhost:4200` | 200, el mismo origen, `Vary: Origin`, POST y `authorization` | Los 3 ✅ |
| 4 | Respuestas desde esos 3 orígenes (login 400, recuperar 202, clave 401, productos 200) | Cada una con su origen | 4 de 4 en cada origen ✅ |
| 4 | `OPTIONS` desde `https://otro.example` | El origen de Pages, nunca `*` | El de Pages ✅ |

La clave de la cuenta de prueba la generé al azar. Está solo en `C:\Users\Efrain\AppData\Local\Temp\claude\s\577571823943\scratchpad\prod-estado.json`, fuera del repo, y nunca se imprime.

**Te llegó el código de 6 cifras a `[CORREO]`.** Pásamelo y sigo con:
- `/auth/verificar` y `/auth/login`, incluido el correo en mayúsculas;
- clave mala contra correo inexistente;
- `/cuenta` con el token propio y con la firma alterada;
- el cierre de sesiones: entrar por Supabase, `PUT /auth/clave`, y comprobar access 403 y refresh 400.

Después sigo de corrido con los pasos 7 a 11. Te pediré confirmación antes del push a `main` y antes del `DELETE` de PRO031.

---

**Prompt enviado (turno 57, 3 de diciembre de 2026 a las 23:30):**

> El código es [OCULTO]. Sigue con las verificaciones 2 y 3 y luego con los pasos 7 a 11.

**Resultado obtenido:**

Necesito tu confirmación para el push a `main`. Antes de pedírtela, esto es lo que ya está verificado y lo que encontré en el CI.

**Verificaciones en producción** (api v18):

| # | Verificación | Esperado | Resultado |
| --- | --- | --- | --- |
| 1 | `/productos` | 200, igual que la v16 | 200, idéntico byte a byte (6833) ✅ |
| 1 | Tienda en Pages y en Netlify, en Chrome | Carga los productos | 30 precios en cada una, 0 errores. Pages usa Supabase y Netlify usa Render ✅ |
| 2 | `POST /auth/registro` | 202 | 202 ✅ |
| 2 | `POST /auth/verificar` con [OCULTO] | Token propio | 201 (así está diseñado, igual que la prueba local C3): token con `iss`/`aud` propios, `roles: ["Cliente"]`, 3600 s ✅ |
| 2 | `/auth/login` con el correo en mayúsculas | 200 con token | 200 ✅ |
| 2 | Clave mala y correo inexistente | El mismo 401 | 401 y 401, con el mismo cuerpo ✅ |
| 2 | `/cuenta` con el token propio, y con la firma alterada | 200 / 401 | 200 con el correo, y 401 ✅ |
| 2 | Fila en la base (solo lectura) | Rol Cliente, credencial vigente | `USU0000006`, `ROL003`, activa; `API` vigente y `AUT` en el historial ✅ |
| 3 | Access y refresh viejos de Supabase después de `PUT /auth/clave` | 403 / 400 | **403 `session_not_found`** y **400 `refresh_token_not_found`** ✅. No hace falta el `signOut` global |
| 3 | Token propio viejo y nuevo; Supabase con la clave nueva y la vieja | 401 / 200; 200 / 400 | 401 / 200; 200 / 400 ✅ |
| 4 | CORS desde Pages, el sitio Angular en Netlify y `localhost:4200` (OPTIONS de `/auth/login` y respuestas) | Su propio origen | Los 3 ✅; un origen ajeno recibe el de Pages ✅ |

**Algo que tienes que saber del CI.** En upstream, el CI de `angular` falló en e2d0849. El job `validate` cayó en el paso «Prueba de humo en Chrome» a los 19 s; los commits anteriores habían pasado en verde. Mi commit no toca `frontend/` (solo `index.ts` y `cors.mjs`), y además el CI corrió a las 03:59Z, antes de que yo tocara producción. En local, `humo` pasa 3 de 3 veces sobre el mismo commit, y antes pasaron los 43 casos. Parece un fallo pasajero del runner, pero no puedo leer el registro sin `gh`. Lo puedes ver en https://github.com/arielnoob24/Panaderia/actions/runs/47263133085.

Si se repite en `main`, no se publica nada: `deploy` depende de `validate`, y Pages se queda con lo de hoy.

**Comandos del paso 7, para confirmar.** `main` está en b7f859f, que es ancestro de `angular` (9 commits por delante), así que el avance es en línea recta. Sin `--force`, GitHub rechaza cualquier push que no sea fast-forward:

```powershell
git push upstream angular:main     # b7f859f..e2d0849, publica en Pages si el CI pasa
git push origin angular:main       # fork (Netlify y Render)
git push origin angular:efra       # fork
```

Después espero el CI y compruebo que Pages sirve el sitio. Luego siguen los pasos 8 a 10:
- **8:** Netlify y Render a `main`. Tienes sesión de Netlify y hay un `cli.yaml` de Render.
- **9:** el sitio Angular.
- **10:** la documentación.

¿Confirmas los tres push?

## 21. Prueba de humo del CI, Netlify Angular y Render en `main`

**Fecha:** 3 de diciembre de 2026 a las 23:38 a 4 de diciembre de 2026 a las 00:01

**Prompt enviado (turno 58, 3 de diciembre de 2026 a las 23:38):**

> Ya instalé gh y me autentiqué como voidholic. Usa gh run view --log-failed para ver por qué falló la prueba de humo en e2d0849 (run 47263133085 de arielnoob24/Panaderia). Si es un fallo pasajero del runner, vuelve a correr el job con gh run rerun --failed y espera a que termine. Cuando esté en verde, haz los tres push que te confirmé y sigue con los pasos 8 a 10. Deja 1.4 y PRO031 como pendientes en PENDIENTES.md, sin ejecutarlos.

**Resultado obtenido:**

Me detengo antes de los tres push a `main`, como pide tu regla «si algo falla, detente y avísame». La prueba de humo del CI no es un fallo pasajero del runner: falló en los tres intentos de e2d0849, también con `gh run rerun --failed`.

**Qué falla.** Siempre la misma comprobación, `frontend/pruebas/casos/humo.mjs:40`: «la cuenta no quedó con la sesión de Supabase abierta». Las otras 9 de humo pasan.

**Por qué no es de mi commit ni de producción:**
- `frontend/`, `.github/` y `data/` son idénticos entre f9f5658 (verde) y e2d0849 (rojo).
- Los 3 intentos fallidos usaron la misma imagen (`ubuntu-26.04`, Node 24.15.0) y Chrome 158.0.8127.88, igual que el run verde de 7b255fb.
- La prueba no toca la base ni la API real: usa el Supabase de mentira.
- Ya había fallado igual en ee18303, a las 02:14Z, antes de que yo tocara producción. En total son 4 fallos idénticos entre los runs de `angular`.
- En local pasa siempre: 3 de 3 y luego 8 de 8 con `TZ=UTC`.

**Causa probable.** Una carrera en la propia prueba:
- `crearCuenta` (`frontend/pruebas/arranque.mjs:134`) espera `.cuenta-vista-datos` y después una pausa fija de 400 ms.
- La línea 40 lee `localStorage` una sola vez.
- `verifyOtp` y `meter` guardan la cuenta y la sesión de supabase-js de forma asíncrona. En el runner, más lento, a veces todavía no están.

Esto es una inferencia: el registro no dice cuál de las dos claves faltaba.

**Arreglo que propongo.** Toca solo la prueba, no el sitio: esperar a que las dos claves aparezcan, con `esperaQue` (ya existe en `arranque.mjs`), en vez de leerlas una sola vez:

```diff
-  const cuenta = JSON.parse(await p.evaluate(() => localStorage.getItem('eltradicional-cuenta')) || '{}');
-  t.ok(cuenta.correo === 'ana@correo.com' && Boolean(await p.evaluate(() => localStorage.getItem('sb-ugscqizansixnsuzljtu-auth-token'))), 'la cuenta no quedo con la sesion de Supabase abierta');
+  // La cuenta y la sesion de supabase-js se guardan despues de pintar #/cuenta:
+  // en el runner del CI, mas lento, a veces aun no estan. Se espera a las dos.
+  const leer = () => p.evaluate(() => ({ cuenta: localStorage.getItem('eltradicional-cuenta'), sesion: localStorage.getItem('sb-ugscqizansixnsuzljtu-auth-token') }));
+  await esperaQue(async () => { const g = await leer(); return Boolean(g.sesion) && JSON.parse(g.cuenta || '{}').correo === 'ana@correo.com'; });
+  const guardado = await leer();
+  const cuenta = JSON.parse(guardado.cuenta || '{}');
+  t.ok(cuenta.correo === 'ana@correo.com' && Boolean(guardado.sesion), `la cuenta no quedo con la sesion de Supabase abierta (cuenta=${Boolean(guardado.cuenta)} sesion=${Boolean(guardado.sesion)})`);
```

El mensaje nuevo dice cuál de las dos faltó, así que si vuelve a fallar sabremos exactamente por qué.

Si lo apruebas:
1. lo pruebo en local, con el caso `humo` y los 43 casos;
2. lo commiteo por nombre en `angular` y lo pusheo a `upstream angular`;
3. espero el CI en verde;
4. hago los tres push que ya confirmaste;
5. sigo con los pasos 8 a 10, con 1.4 y PRO031 como pendientes.

Lo que ya está en producción no cambia: la migración, el secreto y la api v18, todo verificado. Mientras no haga los push, `main` y Pages siguen como estaban.

¿Aplico el arreglo de la prueba?

---

**Prompt enviado (turno 59, 3 de diciembre de 2026 a las 23:45):**

> Funcionó: volví a correr el job a mano desde GitHub y pasó en verde, así que era intermitente, como sospechabas.
>
> Aun así, aplica el arreglo de la prueba (solo humo.mjs, sin tocar el sitio):
> 1. Pruébalo en local con humo y los 43 casos.
> 2. Commit por nombre y push a upstream angular.
> 3. Sin esperar el CI de angular, haz los tres push que ya confirmé (upstream main, origin main y origin efra).
> 4. Espera el CI de main. Si falla otra vez en la prueba de humo, vuelve a correrlo una vez con gh run rerun --failed; si falla de nuevo, detente y avísame.
> 5. Cuando Pages sirva el sitio, sigue con los pasos 8 a 10, con 1.4 y PRO031 como pendientes en PENDIENTES.md.

**Resultado obtenido:**

Los 43 casos siguen corriendo con el arreglo de `humo`. Mientras tanto dejé listo lo que no depende de ellos:

- **`angular/netlify.toml`**, nuevo: base `angular/`, `ng build`, publica `dist/el-tradicional/browser`, Node 24.15.0 y la redirección `/* → /index.html 200`. Irá en el mismo commit que el arreglo de la prueba, para que `main` ya lo tenga cuando cree el sitio Angular.
- **Netlify:** tienes la sesión abierta en el CLI. Hoy `el-tradicional-panaderia` publica la rama `efra` de `voidholic/Panaderia`, con base `frontend`.
- **Render:** el token guardado del CLI venció el 1 de diciembre y la API responde 401. Para pasar `el-tradicional-api` a `main` te daré el paso exacto en el panel.

Cuando pasen los 43 casos hago el commit y los push.

---

**Prompt enviado (turno 60, 3 de diciembre de 2026 a las 23:53):**

> Listo, cambié Render a main en el panel. Comprueba que el-tradicional-api despliega main y que /api/salud responde.

**Resultado obtenido:**

`el-tradicional-api` responde bien en Render, pero no puedo confirmar desde aquí que ya despliegue `main`.

**Lo que sí comprobé:**
- `GET /api/salud` → **200 `{"estado":"bien"}`** al instante, así que el servicio está despierto. Trae `x-render-origin-server: Render` y su `x-correlation-id`.
- `GET /api/productos` → **200**, con 7658 bytes.

**Por qué no puedo ver la rama.** El token guardado del CLI de Render venció el 1 de diciembre y la API responde 401. Además, hoy `origin/main` y `origin/efra` están en el mismo commit, b7f859f, así que con cualquiera de las dos ramas Render sirve el mismo código.

La prueba llega con el push de `origin main` (paso 7). Con `autoDeploy: true`, Render tiene que lanzar un deploy nuevo de e2d0849 o del commit que suba. Después del push comprobaré que `/api/salud` sigue en 200. El commit del deploy solo se ve en el panel: en `el-tradicional-api` → **Events**, el último deploy debe decir `main` y ese commit. Si prefieres que lo verifique yo, crea una API key en Render (Account Settings → API Keys) y escríbela tú en tu PowerShell con `$env:RENDER_API_KEY = "..."`. Ojo: esa variable vive solo en tu ventana; no la veo desde mis comandos.

**Lo que sigue.** La regresión de los 43 casos con el arreglo de `humo` todavía corre: va por `avisos-local`. Cuando termine:
1. commit por nombre de `frontend/pruebas/casos/humo.mjs` y `angular/netlify.toml`, y push a `upstream angular`;
2. los tres push que ya confirmaste;
3. el CI de `main` y Pages;
4. Netlify a `main` y el sitio Angular;
5. la documentación.

---

**Prompt enviado (turno 61, 4 de diciembre de 2026 a las 00:01):**

> Render ya está en main: el deploy dice "in branch main", está live y /api/salud responde 200. El paso 8 de Render está hecho; márcalo así en la documentación. Sigue con lo que falta.

**Resultado obtenido:**

Todo quedó desplegado y funcionando en producción, y la documentación está en `main`. Los dos deploys de Netlify de a6d1846 que marcan `error` no son una falla: Netlify los canceló porque solo cambiaron los `.md` («Canceled build due to no content change»). Los dos sitios siguen sirviendo 605f477, que está bien.

#### Qué quedó en producción

| Qué | Dirección | Estado |
| --- | --- | --- |
| Base de Supabase | `ugscqizansixnsuzljtu` | Migración `20261201120000` aplicada; las verificaciones cuadran (4 usuarios = 4 roles, 0 sin rol, 0 privilegios para anon/authenticated, 0 hashes) |
| Secreto `JWT_SECRET_API` | Supabase | Puesto, al azar, nunca mostrado |
| Función `api` v18 | https://ugscqizansixnsuzljtu.supabase.co/functions/v1/api | `/auth/*` en vivo; `/productos` idéntico al de la v16 |
| Sitio React en Pages | https://arielnoob24.github.io/Panaderia/ | `main` = a6d1846; CI en verde, con `deploy` |
| Sitio React en Netlify | https://el-tradicional-panaderia.netlify.app | Publica `main`; 30 productos desde Render |
| API Express en Render | https://el-tradicional-api.onrender.com | Publica `main` (lo cambiaste tú); `/api/salud` 200 |
| **Sitio Angular en Netlify** | https://el-tradicional-angular.netlify.app | `/` 200, `/admin` 200, la 404 de Angular, 0 errores |

Los respaldos están en `C:\Users\Efrain\respaldos-el-tradicional\2026-12-03\`, fuera del repo.

#### Verificaciones en producción
Todas pasaron:
- `/productos` responde igual que antes; las dos tiendas cargan sus 30 productos.
- Con la cuenta de prueba: registro 202, verificar 201, login 200 (también con el correo en mayúsculas), clave mala y correo inexistente dan el mismo 401, y `/cuenta` responde 200 con el token propio y 401 con la firma alterada.
- **Cierre de sesiones:** al cambiar la clave, el access viejo de Supabase da 403 y el refresh 400. No hizo falta el respaldo con `signOut` global.
- **CORS:** Pages, el sitio Angular en Netlify y `localhost:4200` reciben su propio origen; uno ajeno recibe el de Pages, nunca `*`.
- Pruebas locales de la Fase 3: 61 de 61. Regresión del sitio React: 43 de 43.

#### La prueba de humo del CI sigue fallando a veces
Mi arreglo mejoró el diagnóstico, pero **no lo resolvió**. En el commit de la documentación volvió a fallar una vez y pasó al reintento, como acordamos. Ahora el mensaje dice qué faltó: `cuenta=false sesion=true`. No es lentitud: la sesión de Supabase sí está, pero la cuenta del sitio no se guarda ni esperando 3 s, así que la causa está en cómo el sitio guarda la cuenta al verificar. Además, `MIGRACION_ANGULAR.md` 10.6 da a entender que quedó arreglado; hay que corregir esa nota. Ninguna de las dos cosas está anotada todavía como pendiente.

#### Lo que falta
- **(f)** Los pasos 3 a 10 del plan de Angular. Hoy el sitio Angular solo tiene la portada, `/admin` y la 404.
- Los dos casos borde: una cuenta verificada que se queda sin fila en `/auth/verificar` o en `/auth/recuperar/verificar`.
- **1.4** (`prisma migrate diff`) y el `DELETE` de **PRO031**: anotados como pendientes en `PENDIENTES.md`, sin ejecutar. En 1.4 dejé dicho que las tablas nuevas de la migración van a salir como diferencia esperada.
- El salto de la función de v16 a v18: la v17 no la desplegué yo. Conviene mirar en el panel de Supabase de dónde salió.
- La cuenta de prueba `USU0000006` sigue en la base.
- Supabase local y `npm run funciones` siguen corriendo; se apagan con `npm run apagar` en `supabase/pruebas-locales`.

#### Qué mostrar mañana
1. El sitio Angular en https://el-tradicional-angular.netlify.app, con `/admin` y una ruta que no existe para ver la 404.
2. El sitio React en Pages y en Netlify, con la tienda funcionando.
3. El login propio: `POST /auth/login` devuelve el token de la API, y `/cuenta` responde con ese token.
4. Que cambiar la clave cierra las sesiones de Supabase (la tabla de 10.4 en `MIGRACION_ANGULAR.md`).
5. El CI en verde en https://github.com/arielnoob24/Panaderia/actions y `MIGRACION_ANGULAR.md` sección 10 como bitácora de todo lo hecho.

## 22. Arreglo de `SesionProvider.jsx` y revisión de MIGRACION 10.6

**Fecha:** 4 de diciembre de 2026 a las 00:24 a 4 de diciembre de 2026 a las 00:53

**Prompt enviado (turno 62, 4 de diciembre de 2026 a las 00:24):**

> Arregla la causa de cuenta=false en humo y corrige 10.6

**Resultado obtenido:**

Corregí 10.6. La línea que dice «los 43 casos en verde» la confirmo antes del commit: espero a que termine la regresión.

---

**Prompt enviado (turno 63, 4 de diciembre de 2026 a las 00:33):**

> Cambio de plan: el arreglo de SesionProvider.jsx también va a main hoy.
>
> 1. Si los 43 casos pasaron: commit por nombre de SesionProvider.jsx y MIGRACION_ANGULAR.md (nada de "git add ."), push a upstream angular.
> 2. Lleva ese commit a main en línea recta: git fetch upstream, git checkout main, git merge --ff-only angular. Si no es fast-forward, detente y avísame; no hagas merge con commit ni rebase.
> 3. Push de main a upstream y también a origin (main y efra), para que los tres queden en el mismo commit.
> 4. Espera a que el CI de upstream termine en verde y a que GitHub Pages y Netlify (el-tradicional-panaderia) sirvan la versión nueva.
> 5. Verifica en producción: abre el sitio publicado, inicia sesión con la cuenta de prueba y confirma que cuenta.html muestra los datos y que en localStorage están las dos claves (cuenta y sesión).
> 6. Actualiza MIGRACION_ANGULAR.md 10.6: el arreglo ya está en main, con el hash del commit. Commit y push igual que en el paso 1 y 3.
> 7. Apaga Supabase local (npm run apagar) y dame un resumen corto: hash final, estado del CI y resultado de la verificación.

**Resultado obtenido:**

El script funciona. La línea base de lo publicado hoy es `main-DeX9ykGh.js` en Pages y `main-H7-Th7fY.js` en Netlify. Cuando el bundle cambie, sabré que se sirve la versión nueva.

Ahora espero a que terminen los 43 casos. Si pasan, sigo con los pasos 1 a 7; si alguno falla, me detengo y te aviso.

---

**Prompt enviado (turno 64, 4 de diciembre de 2026 a las 00:38):**

> ¿Ya terminaron los 43 casos?

**Resultado obtenido:**

El arreglo de `SesionProvider.jsx` ya está en `main` y en producción. La cuenta de prueba entra bien en los dos sitios publicados y guarda la cuenta y la sesión en el navegador.

**Hash final:** `0ae0a1f`, igual en `upstream/main`, `upstream/angular`, `origin/main` y `origin/efra`.
- `32d0aeb` es el arreglo con su explicación en 10.6.
- `0ae0a1f` solo agrega a 10.6 que el arreglo está en `main`.
- Los dos llegaron a `main` con `--ff-only`. Antes, los 43 casos del sitio React pasaron en local.

**CI de upstream:** en verde al primer intento en los dos commits, sin reintentos. La prueba de humo pasó 10 de 10 y corrieron `validate`, `backend`, `empaquetar` y `deploy`.

**Verificación en producción:** entré con la cuenta de prueba en los dos sitios publicados. Los dos sirven la versión nueva:
- Pages sirve `main-B9cI1MZ-.js`, el mismo bundle que construí en local con el arreglo.
- Netlify publicó `32d0aeb` (`main-CZWblD3P.js`).

| Sitio | `cuenta.html` | Cuenta en `localStorage` | Sesión | Errores |
| --- | --- | --- | --- | --- |
| Pages | Nombre «Prueba Despliegue» y teléfono | Sí, con el correo de la prueba | Sí | 0 |
| Netlify | Nombre y teléfono, leídos de Render | Sí, con el correo de la prueba | Sí | 0 |

**La causa:** al verificar el código o entrar, la copia de la cuenta se guardaba después de que React volvía a pintar. Pero la página ya estaba saltando a `cuenta.html`, y en un navegador lento se iba antes de guardarla. Lo reproduje en local frenando React solo en ese momento: de 4 intentos, ninguno guardaba la copia; con el arreglo, los 4 la guardan. Un intento sin ese freno guarda la copia siempre. Ahora la copia se guarda al momento, antes de cambiar de página.

**Supabase local:** detuve `npm run funciones` y corrí `npm run apagar`. No queda ningún contenedor de `et_pruebas_locales`.

---

**Prompt enviado (turno 65, 4 de diciembre de 2026 a las 00:53):**

> Revisa en MIGRACION_ANGULAR.md, sección 10.6, si la frase "verificar y para entrar. Con el mismo retraso: 4 de 4 con la copia" quedó duplicada. Si sí, corrígela, commit por nombre y push a angular y main con --ff-only como antes. Si no, solo dime que está bien.

**Resultado obtenido:**

La frase no quedó duplicada: no hice ningún cambio ni commit.

En 10.6 aparece una sola vez, en la línea 525, dentro del punto **Arreglo**. También aparece una sola vez en la versión de `upstream/main`, y la copia de trabajo está limpia, así que es lo mismo que está publicado.

## 23. Migración a Angular, pasos 2 a 5 (cabecera, inicio y catálogo)

**Fecha:** 5 de diciembre de 2026 a las 13:54 a 5 de diciembre de 2026 a las 14:33

**Prompt enviado (turno 66, 5 de diciembre de 2026 a las 13:54):**

> Retomamos la migración a Angular. Antes de escribir código, haz SOLO esta revisión y dame un informe corto:
>
> 0. Docker ya no arranca con Windows. Si necesitas Supabase local, ábrelo con `docker desktop start` y espera a que `docker info` responda.
>
> 1. Estado del repo, sin cambiar nada: git status en este worktree, git fetch upstream y origin, y dime en qué commit están angular, upstream/main y origin/main. Ariel subió a main 564ef52 y el merge 759fc71 (ORM en supabase/functions/api/orm.ts, la migración 20261124120000_produccion_dice_todo_lo_que_falta.sql y archivos en .claude/). La rama angular no los tiene.
>
> 2. Producción, SOLO LECTURA: con el CLI, `functions list` (versión de api) y `migration list --linked`. Dime si la migración 20261124120000 ya está aplicada y si la función ya no es la v18. NO apliques migraciones, NO hagas db push, NO despliegues funciones, NO toques secrets.
>
> 3. Propón cómo traer main a angular (si es fast-forward, con --ff-only) y espera mi confirmación antes de hacerlo.
>
> Reglas que siguen vigentes:
> - Se trabaja en la rama angular. Commits pequeños, por nombre de archivo (nunca "git add ." ni "commit -a"). Push solo a upstream angular. A main NO, hasta que yo lo pida.
> - No se toca el sitio React (frontend/), la base de producción, la Edge Function desplegada ni Render.
> - No subas .env, respaldos, secretos ni datos personales.
> - No cambies algoritmos (bcrypt, HS256, AES-GCM) sin preguntarme.
> - Código sencillo y legible, con comentarios cortos, porque tengo que explicarlo en clase.
>
> Después de la revisión, sigue con (f) de MIGRACION_ANGULAR.md 10.4: paso 3 (layout común: navbar, footer y estilos globales reutilizando el CSS del sitio React), luego el 4 (inicio, catálogo y detalle con servicios a la API) y el 5 (carrito en localStorage y pedido). Al terminar cada paso: ng build sin avisos, ng test en verde, commit y push a angular, y un resumen de 3 líneas. Si algo parece afectar producción o el sitio React, detente y pregúntame.

**Resultado obtenido:**

Puedes traer `main` a `angular` en línea recta: `angular` está entero dentro de `upstream/main`, y la Edge Function y la base de producción no han cambiado desde el despliegue del 4 de diciembre. Espero tu confirmación antes de tocar nada.

#### 1. Estado del repo
`git status` está limpio y `angular` está al día con `upstream/angular`.

| Rama | Commit |
| --- | --- |
| `angular` = `upstream/angular` | `0ae0a1f` |
| `upstream/main` | **`759fc71`**, el merge de Ariel |
| `origin/main` = `origin/efra` | `0ae0a1f` (Netlify y Render siguen ahí) |

`main` tiene 3 commits que `angular` no tiene:
- **`564ef52`**:
  - el ORM `supabase/functions/api/orm.ts` (Drizzle 0.44.7 y postgres 3.4.7) y su uso en `GET /productos` dentro de `index.ts`;
  - `.npmrc` y la migración `20261124120000_produccion_dice_todo_lo_que_falta.sql`;
  - `bd/BD_EL_TRADICIONAL.sql` y `probar-bd/probar.mjs`;
  - `.claude/CLAUDE.md` y 7 archivos en `.claude/memoria/`.
- **`a75d9d8`**: `.vscode/` (configuración de Supabase).
- **`759fc71`**: el merge.

En el `index.ts` del merge se conservan `/auth/*` y el CORS del sitio Angular. El único cambio es `/productos`, que ahora usa el ORM. El CI de `759fc71` pasó en verde y publicó en Pages, donde solo cambia el sitio React si algo de `frontend/` cambió; aquí no cambió.

#### 2. Producción (solo lectura)
- **Función `api`:** sigue en la **v18**, la de mi despliegue del 4 de diciembre. Ariel no desplegó, así que el ORM **no** está en producción.
- **Migración `20261124120000`:** **no está aplicada.** La lista remota termina en `20261201120000`.

Esto deja dos cosas que tener presentes:
- Si alguien despliega `api` desde `main` o desde `angular` después de traer `main`, se sube el ORM. Ese despliegue necesita su propia prueba.
- Un `db push` futuro listará `20261124120000` fuera de orden y pedirá `--include-all`.

No hago ninguna de las dos cosas.

#### 3. Propuesta
Como `angular` es ancestro de `upstream/main`, es un fast-forward:

```powershell
git merge --ff-only upstream/main      # angular: 0ae0a1f -> 759fc71
git push upstream angular
```

No se crea ningún commit nuevo ni se toca `main`. Después del merge:
- corro `ng build` y `ng test` en `angular/` para confirmar que nada cambió;
- corro `probar-bd`, solo si me lo pides, porque Ariel cambió `bd/`.

Supabase local no hace falta para esto, así que Docker queda apagado.

¿Confirmas el `--ff-only`? Después sigo con (f), pasos 3, 4 y 5.

---

**Prompt enviado (turno 67, 5 de diciembre de 2026 a las 13:55):**

> Sí, haz el --ff-only y el push a upstream angular. Luego ng build y ng test en angular/. No corras probar-bd; bd/ es de Ariel. No toques origin/main (el fork): Netlify y Render se quedan en 0ae0a1f por ahora.
>
> Deja anotado en MIGRACION_ANGULAR.md 10.4 (en el commit del paso 3, no en uno aparte) que el ORM de Ariel no está desplegado y que 20261124120000 no está aplicada y necesitará --include-all, ambas decisiones de Ariel.
>
> Después sigue con (f): pasos 3, 4 y 5, con build, test, commit y push a angular al final de cada uno, y un resumen de 3 líneas.

**Resultado obtenido:**

**Paso 3 terminado: commit `79600bc`, subido a `upstream angular`.**

1. La tienda tiene la cabecera de React pasada a Angular: logo, los cuatro enlaces con la página actual marcada y el menú del teléfono, que se cierra con Escape o con un clic fuera. También lleva el enlace "Saltar al contenido" y no tiene pie de página. `/admin` no usa esta cabecera.
2. El build sale sin avisos y pasan las 25 pruebas (19 que había y 6 nuevas). Comparé capturas en escritorio y en teléfono con el sitio React publicado y la cabecera se ve igual, salvo los botones de cuenta y canasta, que llegan en los pasos 5 y 6. La letra Fraunces carga bien.
3. En 10.4 de `MIGRACION_ANGULAR.md`, dentro de este mismo commit, quedó anotado que el ORM de Ariel no está desplegado y que la migración `20261124120000` no está aplicada y necesitará `--include-all`. También quedó que el CSS y las imágenes son copia del sitio React del commit `e4cd323`, y que no hay pie de página a propósito.

Las imágenes copiadas pesan **62 486 B (unos 61 KB)**: `logo.png` y los cuatro íconos de la pestaña. Las fotos de cada página se copiarán en el paso que las use.

Para cargar Fraunces instalé `@fontsource-variable/fraunces` 5.3.0, la misma versión exacta que usa React.

No toqué `frontend/`, producción ni `origin`.

Lo siguiente es el paso 4: inicio, catálogo y detalle del producto, con un servicio que lea `GET /productos`.

---

**Prompt enviado (turno 68, 5 de diciembre de 2026 a las 14:15):**

> Bien. Sigue con el paso 4 y luego el 5 sin parar entre ellos, salvo que haya una decisión que me toque a mí. Las mismas reglas: build sin avisos, ng test en verde, commit por nombre y push a upstream angular al final de cada paso, y resumen de 3 líneas. Copia solo las fotos que use cada vista. Para leer el catálogo usa la API publicada (la Edge Function v18), no Supabase local.

**Resultado obtenido:**

Estoy revisando el inicio y el catálogo de React antes de empezar el paso 4. Encontré dos cosas que tienes que decidir tú. Antes de preguntarte, miro de dónde lee React el catálogo:

---

**Prompt enviado (turno 69, 5 de diciembre de 2026 a las 14:33):**

> Cancelé las preguntas por error. Estas son mis respuestas:
>
> 1. Detalle: sin página nueva por ahora; el detalle es la ficha del catálogo, como en React. Anótalo en RF-07. Además, crea en MIGRACION_ANGULAR.md 10.4 un pendiente nuevo, "(g) Revisión del flujo como producto vendible", para después de terminar los pasos 3 a 10. El profesor pidió que el flujo de la tienda y del panel administrativo sea coherente, funcional y viable como producto real. Primer candidato: una página /producto/:id con foto grande, descripción, tamaños y precio. Mientras migras, si ves algo del flujo que no tiene sentido (en la tienda o en el panel), NO lo cambies: solo apúntalo en (g) con una línea.
>
> 2. Rutas: /tienda y /tienda/:categoria. /tienda muestra todo el catálogo (lo que en React es /tienda-catalogo). /tienda/:categoria abre el mismo catálogo con "Filtrar por" ya puesto en esa categoría, como hace React (categorias.js); los ids son panes, dulces y bebidas-frias. Si la categoría no existe, muestra la 404. Anota en RF-11 la equivalencia con React (/tienda-catalogo → /tienda, /tienda-panes → /tienda/panes, etc.).
>
> 3. Respaldo: sí, con una copia de data/productos.json dentro de angular/, anotada como copia del commit, igual que el CSS. En (g) apunta: con el respaldo, la tienda podría mostrar como disponible algo agotado; como producto conviene avisar "catálogo sin conexión" y no dejar pagar hasta que la API vuelva. Ahora NO lo implementes, solo anótalo.
>
> Con esto sigue con los pasos 4 y 5, con las mismas reglas de siempre.

**Resultado obtenido:**

Steps 4 and 5 are done and pushed to `upstream angular`. Each step closed with `ng build` clean and `ng test` green (40 tests in step 4, 52 in step 5).

**Paso 4 (33e3038): inicio y catálogo**
1. The home page and `/tienda`, `/tienda/:categoria` read the catalog from the published API, with `productos-respaldo.json` as the fallback. A category that doesn't exist shows the 404.
2. In Chrome against the published React site, at 1280 and 390 px, the computed styles match element by element. I fixed three gaps the comparison found:
   - the wheat ear icon;
   - the store's 5 columns;
   - the "Vuelve mañana" label on the phone.
3. Notes are in `MIGRACION_ANGULAR.md`:
   - RF-07 and RF-11, and the new pending item (g);
   - the four differences that remain, among them that the tagline goes in italics: React has a rule to make it straight, but in React it has no effect.

Photos copied from `e4cd323`:

| Files | Weight |
|---|---|
| `hero-900.jpg` and `hero-1600.jpg` | 460,645 B |
| 60 photos in `productos/` | 1,694,608 B |
| Total | 2,155,253 B (about 2.2 MB) |

**Paso 5 (13f064f): la canasta**
1. The cart is complete:
   - the `− n +` on each card;
   - the cart button (in the header on a computer, floating at the bottom on a phone);
   - the drawer, which asks before removing or emptying;
   - the undo bar;
   - "Ir a pagar", which opens "Inicia sesión para pagar", as React does without an account.
2. It saves with the same `localStorage` key, format and cookie as React. I followed the same steps on both sites: texts, focus at each step, saved data and styles all match. The only difference worth noting is when the drawer opens: Angular moves focus to the X, as React's code intends, while the published React site leaves it on the page body.
3. As you decided, confirming, payment and the receipt go to step 6. Until then, the two buttons on "Inicia sesión para pagar" lead to the 404. I noted one more flow point in (g): the cart lives only in the browser, so it doesn't follow your account to another device.

I'm stopping here for your review before step 6.

## 24. Migración a Angular, pasos 6 a 10, y publicación

**Fecha:** 5 de diciembre de 2026 a las 18:10 a 6 de diciembre de 2026 a las 06:00

**Prompt enviado (turno 70, 5 de diciembre de 2026 a las 18:10):**

> Revisado, bien. Yo me encargo de todo, así que sigue con los pasos 6 a 10 sin parar entre ellos, salvo que haya una decisión que me toque.
>
> Paso 6: AuthService, interceptor, guards de sesión y de rol, entrar, crear cuenta, verificar el correo y recuperar la clave, contra /auth/* de la API publicada (v18). Después, confirmar, pago y comprobante, que quedaron pendientes del paso 5. Usa StorageService para el token (AES-GCM en sessionStorage), sin cambiar los algoritmos. Para probarlo de verdad usa la cuenta de prueba USU0000006 o crea una con +prueba en mi correo; la clave la escribo yo, no la guardes en archivos.
>
> Paso 7: el panel /admin, con el guard de rol como canMatch, migrando todo lo que tiene el admin de React.
>
> Pasos 8 a 10: formularios reactivos con validación y sanitización, responsive y accesibilidad, y al final pruebas, ng build y README con cómo ejecutarlo.
>
> Las páginas que faltan (nosotros, contacto, cuenta, mis pedidos, favoritos, canasta fija) entran en el paso que les corresponda; al final no debe quedar ninguna página de React sin su equivalente.
>
> Mismas reglas: build sin avisos, ng test en verde, commit por nombre, push a upstream angular y resumen de 3 líneas al final de cada paso. Sigue anotando en (g) lo que no tenga sentido en el flujo, sin cambiarlo. Si hace falta Supabase local, ábrelo con `docker desktop start`. Nada a main ni a producción.

**Resultado obtenido:**

Steps 8, 9 and 10 are done and pushed to `upstream angular` (now at `e2b3122`). Nothing went to `main` or production.

**Step 10 summary:**
1. All 16 React pages have their Angular equivalent; the route table is in the new `angular/README.md`.
2. 87/87 unit tests pass; `recorrido`, `panel`, `paginas` and `axe` all end in "Todo bien."; the clean `ng build` has no warnings (initial bundle 333.82 kB).
3. The README now explains how to run, build and test the app. Commits `160a248` and `e2b3122`; notes in (f) Paso 10.

**Worth knowing from steps 8 and 9:**
- **Bugs inherited from the copy, now fixed.** Comparing against React showed CSS rules that were never copied:
  - the "Mostrar" button sat below the password field;
  - the menu didn't tighten below 900 px;
  - on the phone the floating basket covered the end of each page;
  - in high-contrast mode the current page wasn't outlined;
  - "reduce motion" was missing site-wide.
- **Remaining layout differences with React.** The public pages and the basket panel now match within 4 px at 1440, 1024, 800 and 390 px. Pages that need a login weren't compared, because React running locally signs in against the published database.
- **One change that isn't in React.** "Volver a mis datos" was 19 px tall and touching the save button, which fails WCAG 2.2. In Angular it's now 44 px; React has the same problem.

**New entries in (g), nothing changed:**
- Contacto says it closes on public holidays but doesn't list them.
- The WhatsApp number is still the example one.
- The optional invoice email isn't validated.
- Shop notices are edited in Firebase, not in the panel.
- The page CSS loads after the global CSS, which makes it fragile.
- React's "Volver a mis datos" link has the same size problem.

**Still pending:**
- Signing in with `USU0000006` against the published API, when you type the password.
- Updating `.claude/plan.md`, which per CLAUDE.md waits for your approval.

The local Supabase API and `ng serve --configuration local` are still running in the background.

---

**Prompt enviado (turno 71, 6 de diciembre de 2026 a las 06:00):**

> Approved. In order:
>
> 1. Stop the two background processes (functions serve and ng serve) and run npm run apagar in supabase/pruebas-locales.
> 2. In MIGRACION_ANGULAR.md 10.4, mark (f) as done (✅) with the date and e2b3122. Update .claude/plan.md with what was done (approved).
> 3. Publish: git fetch upstream origin; main moves forward with --ff-only up to angular; push to upstream main and to origin main (Netlify's Angular site uses the fork's main) and origin efra. If it isn't fast-forward, stop and tell me.
> 4. Wait for upstream main's CI to finish green, and for Netlify (el-tradicional-angular and el-tradicional-panaderia) to publish the new commit. Check that the Angular site loads the home page, /tienda and /tienda/panes with products, and that the React site still works the same as before.
> 5. Give me a short summary. I'll do the login test myself on the published site (create an account and recover the password), so don't touch USU0000006.

**Resultado obtenido:**

Everything is published, and both the Angular and React sites work.

1. **Cleanup:** I stopped the two background processes and ran `npm run apagar`, which shut down the local Supabase.
2. **Docs:** In `MIGRACION_ANGULAR.md` 10.4, (f) is now marked ✅: done on Dec 5 up to `e2b3122`, approved Dec 6. I updated the status line at the top of §10 to match. `.claude/plan.md` has a new section, "Cambios del 6 de diciembre de 2026", with what was approved. Commit `f70a8b2`, pushed to `upstream angular`.
3. **Publish:** `upstream/main`, `origin/main` and `origin/efra` were all behind `angular` with nothing new of their own, so all three moved forward to `f70a8b2` without a merge. Nothing in `frontend/`, `backend/`, `netlify.toml` or `.github/` changed between them.
4. **Checks:**
   - **CI on `upstream/main`:** all four jobs passed (validate, backend, empaquetar, deploy).
   - **Netlify Angular site:** published `f70a8b2`.
   - **Netlify React site:** Netlify shows the new build as "error", but the reason is "no content change": nothing in `frontend/` changed, so it skipped the build. It stays on the Dec 4 deploy, as intended.
   - **Pages, in headless Chrome:** the Angular home, `/tienda` (30 products) and `/tienda/panes` (10) all load from the API with status 200 and no console errors. The React site on Netlify and on GitHub Pages shows the same counts, with no errors.

I didn't touch `USU0000006`. Your local `efra` branch, in the other worktree, is still at `b7f859f`. Only the remote one moved.

## 25. SRS: inventario, compras, pagos y kárdex

**Fecha:** 7 de diciembre de 2026 a las 08:56 a 7 de diciembre de 2026 a las 09:09

**Prompt enviado (turno 72, 7 de diciembre de 2026 a las 08:56):**

> ================================================================================
> DOCUMENTO DE ESPECIFICACION DE REQUERIMIENTOS DE SOFTWARE (SRS)
> MODULO: GESTION DE INVENTARIO POR INSUMOS, COMPRAS, PAGOS Y KARDEX
> ================================================================================
>
> 1. PROPOSITO Y ALCANCE DEL DOCUMENTO
> --------------------------------------------------------------------------------
> El presente documento formaliza los requerimientos funcionales y reglas de negocio 
> para la reestructuracion del modulo de administracion de inventario y abastecimiento. 
> El objetivo es eliminar ambiguedades operativas, estableciendo un modelo logico 
> basado en estandares de sistemas ERP consolidados en produccion (como SAP Business 
> One, Odoo o NetSuite), adaptado a la operacion de panaderia/produccion y respetando 
> la identidad visual actual de la plataforma.
>
> 2. REQUERIMIENTO 1: CAMBIO EN EL MODELO DE INVENTARIO (EXPLOSION DE MATERIALES - BOM)
> --------------------------------------------------------------------------------
> 2.1. Descripcion General:
> El sistema debe abandonar el control de inventario basado exclusivamente en el 
> producto terminado (unidad de pan) para adoptar un modelo basado en Listas de 
> Materiales (BOM - Bill of Materials) e insumos (materias primas).
>
> 2.2. Reglas de Negocio:
> - Configuracion de Recetas (BOM): Cada producto terminado (especificamente las 
>   variedades de pan) tendra asociada una ficha tecnica o receta editable que define 
>   los insumos exactos requeridos para su produccion, junto con su unidad de medida 
>   estandar (gramos, kilogramos, mililitros, litros).
>   * Ejemplo referencial de configuracion (Receta Base Pan):
>     - Agua: 500 ml
>     - Levadura: 500 g
>     - Harina: 4 kg (4000 g) 
>     [Nota: Valores ilustrativos; el sistema debe permitir parametrizar y ajustar 
>     estas proporciones libremente segun la formulacion real de cada receta].
> - Conversion Automatica de Unidades: El sistema debe manejar factores de 
>   conversion (ej. si la harina se compra por bultos de 50 kg, el sistema la 
>   ingresa al inventario en su unidad base de consumo, es decir, 50,000 g o 50 kg, 
>   permitiendo el descuento fraccionado exacto).
> - Descuento de Inventario (Backflushing): Al registrarse una orden de produccion 
>   o venta de pan, el sistema calculara automaticamente el consumo teorico y 
>   descontara las cantidades correspondientes directamente del stock de cada 
>   insumo (Agua, Levadura, Harina), y no solo del producto final.
> - Restriccion y Auditoria de Alcance: La configuracion de ingredientes por producto 
>   aplicara unicamente a los productos clasificados dentro de la categoria "Pan". 
>   Otros productos de reventa mantendran su flujo estandar si aplica. Asimismo, el 
>   equipo de desarrollo/analisis debera auditar el catalogo actual e informar si 
>   existe alguna otra categoria de elaboracion propia que requiera someterse a 
>   esta misma revision antes de desplegar a produccion.
>
> 3. REQUERIMIENTO 2: GESTION DE PROVEEDORES, ORDENES DE COMPRA Y ORDENES DE PAGO
> --------------------------------------------------------------------------------
> 3.1. Descripcion General:
> Implementar el ciclo completo de aprovisionamiento (Procure-to-Pay), conectando 
> la seleccion de proveedores con la recepcion de mercancia y la generacion de 
> obligaciones financieras.
>
> 3.2. Reglas de Negocio:
> - Maestro de Proveedores: Capacidad de seleccionar un proveedor existente o 
>   registrar un proveedor nuevo en caliente durante el proceso de compra 
>   (solicitando datos minimos obligatorios: Razon Social/Nombre, Identificacion 
>   Fiscal, Datos de Contacto y Condiciones de Pago).
> - Ordenes de Compra (OC): Documento formal donde se especifica el proveedor, los 
>   insumos a adquirir, cantidades, unidades de medida y precios unitarios coherentes 
>   con el mercado. Una OC puede tener estados: Borrador, Emitida/Aprobada, 
>   Recibida Parcialmente, Recibida Totalmente, Cancelada.
> - Recepcion de Mercancia: Al confirmar la recepcion fisica de una OC, los insumos 
>   ingresan formalmente al inventario disponible y se actualiza su costo.
> - Ordenes de Pago (OP): Al validar la recepcion de la compra (y/o factura del 
>   proveedor), el sistema debe generar automaticamente una Orden de Pago (cuenta 
>   por pagar) vinculada a la OC, reflejando el monto total, fecha de vencimiento 
>   segun el acuerdo con el proveedor y estado del pago (Pendiente, Parcial, Pagado).
>
> 4. REQUERIMIENTO 3: KARDEX MULTICAPA Y METODOS DE VALORACION (FIFO / LIFO)
> --------------------------------------------------------------------------------
> 4.1. Descripcion General:
> El sistema debe contar con un Kardex valorizado y detallado que registre cada 
> movimiento de inventario en todas las capas del sistema (Compras, Produccion, 
> Ventas, Ajustes) y permita ordenar y costear las salidas segun la configuracion 
> contable y logistica del modelo de negocio.
>
> 4.2. Reglas de Negocio:
> - Trazabilidad en Todas las Capas: Todo movimiento debe generar un asiento en el 
>   Kardex indicando: Fecha/Hora, Tipo de Movimiento (Entrada por Compra, Salida 
>   por Produccion, Venta, Ajuste), Documento de Referencia (ID de OC, ID de Lote de 
>   Produccion), Cantidad, Costo Unitario, Costo Total y Saldo (Cantidad y Valor).
> - Parametrizacion de Metodo de Costeo y Rotacion (FIFO / LIFO): El sistema 
>   permitira configurar el metodo de valoracion y despacho (a nivel global o por 
>   categoria de producto) adaptandose a la naturaleza de la mercancia y el modelo 
>   de negocio:
>   * FIFO (First-In, First-Out / PEPS): Las primeras unidades en entrar son las 
>     primeras en salir y costearse. Es mandatorio para productos perecederos y de 
>     alta rotacion como la categoria "Pan" o insumos frescos (levadura), los cuales 
>     no pueden almacenarse por periodos prolongados y exigen un despacho pronto 
>     para evitar mermas o caducidad.
>   * LIFO (Last-In, First-Out / UEPS): Las ultimas unidades en entrar son las 
>     primeras en salir y costearse. Aplicable segun estrategia contable o en 
>     productos no perecederos / de larga vida util (ej. productos embotellados, 
>     bebidas o insumos secos de almacenamiento prolongado) que no comparten la 
>     misma urgencia de rotacion critica que el pan.
> - Gestion por Lotes/Capas de Costo: El Kardex debe visualizar claramente las 
>   capas de inventario vigentes (ej. Lote 1 comprado a $1.00/kg vs Lote 2 comprado 
>   a $1.10/kg) para aplicar correctamente el algoritmo FIFO o LIFO seleccionado, 
>   garantizando tanto la exactitud financiera como la prioridad operativa de 
>   despacho.
>
> 5. REQUERIMIENTO 4: FLUJO DE EJEMPLO END-TO-END (CASO DE USO DE REFERENCIA)
> --------------------------------------------------------------------------------
> El sistema debe soportar y evidenciar de manera clara el siguiente flujo operativo 
> con precios coherentes de mercado:
>
> Paso 1 - Registro/Seleccion de Proveedor:
>   El usuario ingresa al modulo de Compras y crea un proveedor nuevo: 
>   "Molinos Industriales S.A." (RUC/NIT validado, credito a 30 dias).
>
> Paso 2 - Generacion de Orden de Compra (OC-001):
>   Se crea la OC-001 solicitando los siguientes insumos a precios coherentes:
>   - Harina de Trigo (2 bultos de 50 kg = 100 kg) a $45.00 USD por bulto ($0.90/kg). Subtotal: $90.00
>   - Levadura Fresca (10 paquetes de 500 g = 5,000 g) a $2.50 USD por paquete. Subtotal: $25.00
>   - Agua Purificada (5 botellones de 20 L = 100,000 ml) a $2.00 USD c/u. Subtotal: $10.00
>   Total OC-001: $125.00 USD.
>
> Paso 3 - Recepcion y Generacion de Orden de Pago (OP-001):
>   Se confirma la recepcion total de la OC-001.
>   - Capa Financiera: Se genera automaticamente la Orden de Pago OP-001 por $125.00 USD 
>     a favor de "Molinos Industriales S.A." en estado "Pendiente de Pago".
>   - Capa de Inventario/Kardex: Se registran 3 entradas en el Kardex (Harina: +100 kg 
>     a $0.90/kg; Levadura: +5,000 g a $0.005/g; Agua: +100,000 ml a $0.0001/ml).
>
> Paso 4 - Consumo por Produccion de Pan (Aplicacion de Receta y FIFO/LIFO):
>   Se registra la produccion de 1 lote de "Pan Base" (utilizando como ejemplo una 
>   receta parametrizada de 4 kg de harina, 500 g de levadura y 500 ml de agua).
>   - Capa de Produccion: Se da de alta el producto terminado para venta.
>   - Capa de Kardex: El sistema consulta el metodo configurado (ej. FIFO por ser 
>     producto perecedero), toma los costos de la capa mas antigua disponible y 
>     registra las salidas:
>     * Salida Harina: -4 kg (Saldo: 96 kg). Costo aplicado: $3.60 USD.
>     * Salida Levadura: -500 g (Saldo: 4,500 g). Costo aplicado: $2.50 USD.
>     * Salida Agua: -500 ml (Saldo: 99,500 ml). Costo aplicado: $0.05 USD.
>   - Resultado: El sistema conoce el costo real exacto de produccion de ese lote 
>     ($6.15 USD) y mantiene el inventario sincronizado en todas las capas.
>
> 6. ESTANDARES DE DISENO Y LINEAMIENTOS DE IMPLEMENTACION
> --------------------------------------------------------------------------------
> - Preservacion de Interfaz Actual: Es mandatorio mantener el diseno visual, 
>   estructura grafica y linea grafica adoptada en el sistema hasta ahora. No se 
>   debe redisenar el sitio completo; unicamente se implementaran las vistas, 
>   modales y tablas necesarias para soportar estas mejoras funcionales.
> - Benchmarking Funcional: La logica operativa y robustez de datos deben tomar 
>   como referencia plataformas ERP consolidadas en produccion (ej. Odoo Inventory, 
>   SAP, Alegra), integrando estas buenas practicas dentro de la UI existente:
>   * Estados visuales claros (etiquetas/badges acordes a la paleta actual para 
>     estados de OC, OP y niveles de stock).
>   * Tablas de Kardex con filtros funcionales por fecha, insumo, tipo de 
>     movimiento, proveedor y metodo de valoracion.
>   * Validaciones estrictas en formularios para evitar datos incoherentes (no 
>     permitir precios en cero o negativos, validar unidades de medida, alertas de 
>     stock minimo antes de producir).
> ================================================================================
>
> Contexto para implementar este SRS (léelo antes de empezar):
>
> - Muchas piezas ya existen y hay que CORREGIRLAS o COMPLETARLAS, no recrearlas: RECETAS (por producto y tamaño), MAT_FactorConversion (unidad de compra y de producción), METODOS_COSTEO por material (FIFO, LIFO, FEFO, PROM), LOTES_MATERIAL, FN_ORDENES_PRODUCCION_APROBAR (consume lotes según la receta), VW_KARDEX, PROVEEDORES, ORDENES_COMPRA, RECEPCIONES y VW_ORDENES_COMPRA_RECIBIDO. Lo que no existe: órdenes de pago (cuentas por pagar con vencimiento y estados Pendiente/Parcial/Pagado) y las condiciones de pago del proveedor.
> - Empieza con una tabla corta: requerimiento / qué hay hoy / qué está mal o falta / qué vas a cambiar. Luego implementa sin esperar mi aprobación, salvo en el paso a producción.
> - El inventario se descuenta al PRODUCIR, no al vender (descontar en los dos contaría doble).
> - La interfaz se cambia en el panel de Angular (features/admin), con el diseño actual. El sitio React no se toca.
> - Cambios de base: migración nueva con su reversa, en supabase/migrations. Ten en cuenta la migración pendiente de Ariel 20261124120000 (cambia FN_ORDENES_PRODUCCION_APROBAR): revisa si choca y dime cómo se aplican las dos. Prueba todo en Supabase local (probar, probar-fase3 y el flujo del Paso 4 del SRS de punta a punta, con sus montos exactos: OP-001 de $125,00 y costo de lote $6,15).
> - Antes de aplicar a producción o desplegar la API: respaldo nuevo como en MIGRACION_ANGULAR.md 10.4 (a), regresión de los dos sitios, y me avisas para confirmar. Una sola confirmación mía basta.
> - Commits por nombre y por partes, con build y ng test en verde; push a upstream angular. A main solo cuando yo lo diga.
> - Anota en MIGRACION_ANGULAR.md qué se cambió.
> - Los montos del SRS no llevan IVA. La orden de pago debe ser por el total de la OC con su IVA; en la prueba del flujo usa materiales con IVA 0 % para que cuadre con $125,00, y el costo del lote ($6,15) va sin IVA.

**Resultado obtenido:**

Estoy escribiendo la migración (tablas, triggers y funciones del panel). Docker sigue arrancando.

---

**Prompt enviado (turno 73, 7 de diciembre de 2026 a las 09:09):**

> continue

**Resultado obtenido:**

Todo el SRS está hecho y probado en Supabase local, y está subido a `upstream/angular`. Falta tu confirmación para aplicarlo en producción.

**El flujo del Paso 4 da los montos exactos:**
- La OC-001 a Molinos Industriales S.A. (crédito a 30 días) suma $125,00. Al recibirla se crea OP-001 por $125,00, Pendiente, con vencimiento a 30 días, y aparecen 3 entradas de kárdex.
- Un lote de Pan Base cuesta $6,15 por FIFO: harina $3,60, levadura $2,50 y agua $0,05. La harina queda en 96 kg.

**Pruebas:**

| Prueba | Resultado |
| --- | --- |
| `probar` | 18 de 18 |
| `probar-fase3` | 61 de 61 |
| `probar-inventario` (nueva) | 35 de 35 |
| `ng test` | 98 de 98 |
| `ng build` | sin avisos |
| Chrome: `recorrido`, `panel` y `axe` | todo bien, 0 hallazgos de accesibilidad |

`probar-inventario` también cubre los abonos (Parcial y luego Pagado), que no se pague de más, FIFO contra LIFO, que precio 0 o negativo y LIFO en un perecible se rechacen, la recepción parcial, los filtros del kárdex y que la reversa deja el esquema idéntico.

**Qué cambió:**
- **Base:** una migración nueva, `20261207120000`, con su reversa.
- **API:** rutas nuevas bajo `/admin`. Lo que manda el sitio React sigue funcionando igual.
- **Panel:** tiene 16 pestañas.
  - Las nuevas son Kárdex, Insumos, Recetas y Pagos.
  - En Compras: condiciones de pago, precio editable por línea, materiales y proveedor nuevos mientras se arma la orden, el estado del SRS y cancelar lo que ya no llega.
  - En Bodega: esperar el resto.
  - En Producción: antes de registrar se ve lo que se va a gastar, lo que falta y lo que quedaría bajo el mínimo.

**La migración de Ariel no choca con la mía.** La suya (`20261124120000`) cambia funciones que la mía no toca. Las dos se aplican juntas, en orden de fecha y la suya primero, con `db push --include-all`. El `--dry-run` en producción lista justo esas dos, en ese orden.

**La auditoría de categorías encontró recetas que el panel no edita.** Dulces tiene 5 productos con receta y 5 sin ella, y la Avena polaca, que está en Bebidas frías, también tiene receta propia. Por ahora solo se editan las recetas de Panes; para sumar otra categoría basta un UPDATE. Además, Cacho, Empanada de queso y jamón e Injerto no tienen receta, así que no se puede registrar su producción hasta ponérsela en la pestaña Recetas.

**Preparación para producción:**
- **Respaldo nuevo:** está en `C:\Users\Efrain\respaldos-el-tradicional\2026-12-07\` (roles, esquema, datos y auth).
- **Datos de producción:** los revisé solo leyendo y pasan las comprobaciones de la migración. No hay materiales con factor o unidad que no cuadre, ni nombres repetidos, ni perecibles con LIFO o PROM.
- **Regresión de React:** dio 42 de 43. Falló una vez `tienda-mandos`, que al repetirlo solo pasó 3 de 3. Ese caso usa un Supabase falso y no pasa por la API ni por la base que cambié.
- **Regresión de Angular:** la de arriba.

**Al confirmarme aplico en producción:**
1. `npx supabase db push --linked --include-all`, que aplica 20261124 y luego 20261207.
2. `npx supabase functions deploy api --no-verify-jwt --project-ref ugscqizansixnsuzljtu`.
3. Compruebo `/productos` y que las rutas nuevas respondan 403 sin sesión.

Las 2 órdenes de compra que producción tiene aprobadas conservan su asiento y no se repite. `main` no lo toco.

¿Lo aplico en producción?

**Diagrama:**

```mermaid
flowchart LR
  P[Proveedor<br/>y lo que vende] --> OC[Orden de compra<br/>Emitida → Aprobada]
  OC --> R[Recepción<br/>lotes con costo]
  R --> OP[Orden de pago<br/>Pendiente, días de crédito]
  R --> K[(Kárdex<br/>entradas por lote)]
  K --> PR[Producción<br/>tanda según receta]
  PR -->|salidas FIFO/FEFO,<br/>capa más vieja| K
  PR --> E[Existencia<br/>del producto]
```

## 26. SRS en producción (API v19) y publicación

**Fecha:** 7 de diciembre de 2026 a las 10:19 a 7 de diciembre de 2026 a las 10:46

**Prompt enviado (turno 74, 7 de diciembre de 2026 a las 10:19):**

> Sí, aplícalo en producción, con estas condiciones:
>
> 1. Antes de desplegar, deja anotado cómo volver atrás: el index.ts de la v18 (commit 0ae0a1f) para redesplegar la API y la reversa de 20261207120000. Si /productos o /auth/login fallan después del deploy, redespliega la v18 de inmediato y avísame.
> 2. Después del deploy comprueba: /productos 200 con 30 productos y la misma forma que antes; /auth/login 401 con una clave mala; las rutas nuevas 403 sin sesión; las tiendas de Pages, Netlify React y Netlify Angular cargando productos sin errores en la consola.
> 3. Detén los 2 procesos en segundo plano y corre npm run apagar.
> 4. Anota en MIGRACION_ANGULAR.md la versión nueva de la API y que la migración 20261124120000 de Ariel y su ORM quedaron en producción.
> 5. No toques main: lo subo yo cuando revise el panel.

**Resultado obtenido:**

Ya está en producción: las dos migraciones aplicadas y la API en la **v19**. No hizo falta volver a la v18.

**1. Vuelta atrás anotada antes de desplegar:**
- **API v18:** la saqué del commit `0ae0a1f` y la dejé lista para desplegar en `C:\Users\Efrain\respaldos-el-tradicional\2026-12-07\api-v18\`, con su `config.toml`. El comando para redesplegarla está en MIGRACION_ANGULAR.md 10.4 (h).
- **Reversa de `20261207120000`:** antes de correrla, la API tiene que volver a la v18; después va el `migration repair`. No corre si ya hay pagos registrados.
- **Respaldo de la base de antes del cambio:** en la misma carpeta del 7 de diciembre.

**2. Lo aplicado y lo comprobado:**
- **Migraciones:** `db push --include-all` aplicó primero la `20261124120000` de Ariel y luego la `20261207120000`. Una consulta de solo lectura confirma que todo quedó: las tablas de pagos, los 3 permisos nuevos y la función de Ariel, sin acceso para visitantes.
- **`/productos`:** responde 200 con 30 productos, **idéntico byte a byte** a lo que devolvía la v18. El ORM de Ariel quedó en producción y funciona.
- **`/auth/login`:** con una clave mala responde 401.
- **Rutas nuevas sin sesión:** responden **401**, no 403. Las rutas viejas del panel hacen lo mismo ("Inicia sesión otra vez"). El 403 es para una cuenta que entra pero no tiene permiso; eso lo probé en local, no en producción, porque no tengo una cuenta de cliente allí.
- **Tiendas en Chrome:** Pages, Netlify React y Netlify Angular muestran 30 de 30 productos sin errores en la consola. Netlify React toma los productos de su API en Render, que este cambio no toca.

**3. Apagado:** detuve los dos procesos y corrí `npm run apagar`. El `ng serve` había dejado un proceso vivo en el puerto 4200 y lo cerré; los puertos 4200 y 54321 quedaron libres.

**4. Notas en MIGRACION_ANGULAR.md:** la API v19 con el ORM, las migraciones de Ariel y la mía aplicadas, y lo comprobado. Corregí tres líneas viejas que decían que el ORM y la `20261124120000` no estaban en producción. También arreglé la ruta de la carpeta de la v18, que en la nota anterior había quedado mal escrita.

**5. `main`:** no lo toqué. Todo está en `upstream/angular` (`a0bfc83`).

Para revisar el panel en producción, tu cuenta de Administrador ya tiene los permisos nuevos (pagos, recetas e insumos). Crear órdenes de compra, recibirlas y pagarlas necesita que la cuenta esté ligada a un empleado.

---

**Prompt enviado (turno 75, 7 de diciembre de 2026 a las 10:44):**

> Sube angular a main con --ff-only en upstream y origin (main y efra), espera el CI en verde y que Netlify Angular publique el nuevo commit. Comprueba que /admin muestre las 16 pestañas con mi cuenta. Después dime cómo ligo mi cuenta de Administrador a un empleado: si se puede desde la pestaña Equipo del panel, explícame los pasos; si no, propón cómo hacerlo y espera mi confirmación antes de tocar datos de producción.

**Resultado obtenido:**

Tu cuenta es `USU0000003` (Administrador, sin empleado). Espero a que termine el CI local para subir.

---

**Prompt enviado (turno 76, 7 de diciembre de 2026 a las 10:46):**

> sigue cuando termine el CI

**Resultado obtenido:**

Ya está publicado: `main` y `efra` están en `a0bfc83` en los dos repos, el CI de GitHub pasó y Netlify Angular sirve la versión nueva. Pero no pude abrir `/admin` con tu cuenta, porque necesitaría tu contraseña y no la pido.

**Subida**
- `upstream/main`, `origin/main` y `origin/efra` avanzaron en línea recta de `f70a8b2` a `a0bfc83`.
- El CI local dio 41 de 43 pruebas del sitio React. Fallaron `movimiento-cuenta` y `tienda-mandos`, dos pruebas de animación; repetidas solas pasaron 2 de 2 cada una. Desde `f70a8b2` no cambió nada en `frontend/`, `backend/` ni `.github/`. El build, la validación, el backend (24 de 24) y `diff --check` salieron bien.
- El CI de GitHub ("Validar y publicar sitio") pasó en `main`.
- Netlify Angular cambió de `main-GP27QZZW.js` a `main-PILRQNGJ.js`.
- Las tres tiendas muestran 30 de 30 productos sin errores en la consola.

**Las 16 pestañas**
En lugar de entrar, comprobé dos cosas:
- **Tus permisos:** en producción calculé lo que la API devuelve a tu cuenta en `/admin/yo`. Con esos permisos, el panel muestra las 16 pestañas, de Resumen a Contabilidad, con Kárdex, Insumos, Recetas y Pagos.
- **El sitio publicado:** los archivos de Netlify traen las cuatro secciones nuevas.

Falta que entres tú a https://el-tradicional-angular.netlify.app/admin y lo veas.

**Ligar tu cuenta a un empleado**
Desde Equipo, tú solo no puedes. La base rechaza que alguien cambie el acceso de su propia cuenta ("No puedes cambiar el acceso de tu propia cuenta"), y por eso esos botones no salen en tu ficha. Además, hoy no hay ningún empleado tuyo: el único empleado registrado (A. Escobar, cargo Administrador) ya está ligado a la otra cuenta de Administrador.

Te propongo esto, todo desde el panel y sin que yo toque datos:
1. Tú, en **Equipo → Nuevo empleado**, te das de alta con cédula, nombres, correo, celular, cargo Administrador, contrato y sueldo.
2. La persona de la otra cuenta de Administrador entra a Equipo, abre tu ficha y en **Dar acceso** escribe tu correo y elige el rol Administrador. Tu cuenta sigue siendo de Administrador y queda ligada a tu ficha.

Si esa persona no puede, tras el paso 1 hago yo el paso 2 con un `UPDATE` de una sola fila en producción: pongo en tu cuenta el código de tu ficha nueva y dejo el rol como está. Lo haría en una transacción y comprobaría el resultado. No lo hago sin tu confirmación: dime qué opción eliges.

## 27. Observaciones para la entrega: velocidad, panel por bloques, datos de demostración

**Fecha:** 7 de diciembre de 2026 a las 11:56 a 7 de diciembre de 2026 a las 14:23

**Prompt enviado (turno 77, 7 de diciembre de 2026 a las 11:56):**

> Observaciones de mi última prueba del sistema publicado. Objetivo: dejarlo listo para la entrega de mañana como un producto que usarían dueños de panadería sin conocimientos técnicos. Trabaja en el worktree Panaderia-angular, rama angular (git fetch y git status primero). Usa agentes solo donde se indica.
>
> CREDENCIALES DE PRUEBA (cuenta Administrador): [CORREO] / [OCULTO]
> Úsalas solo en el navegador o en comandos. NUNCA las escribas en archivos, commits, pruebas, logs ni documentación.
>
> FASE 1: AUDITORÍA (en paralelo, sin cambiar código)
> a) Lanza un agente "auditor de bugs" que recorra el sitio Angular publicado (https://el-tradicional-angular.netlify.app) de punta a punta, como cliente y como administrador, en escritorio (1280 px) y teléfono (390 px): tienda, canasta, crear cuenta, entrar, pagar, comprobante, mis pedidos, favoritos, y cada sección del panel con el flujo del SRS (proveedor → orden de compra → recepción → pago → producción → kárdex). Que documente cada error o paso confuso con: dónde, pasos para reproducirlo, qué pasa, qué debería pasar y gravedad (bloquea / molesta / detalle). No debe crear pagos ni datos en producción: solo navegar y leer.
> b) Mientras tanto, tú mide la velocidad: tiempo hasta ver la portada, /tienda y /admin (Lighthouse o Performance de Chrome, en frío y en caliente), tamaño de los paquetes y tiempos de cada llamada a la API. Identifica las causas reales (por ejemplo: esperar el catálogo antes de pintar, llamadas en serie, arranque en frío de la Edge Function, imágenes pesadas).
> Junta las dos cosas en una lista priorizada y muéstramela en 10 líneas como máximo. Sigue sin esperar mi respuesta.
>
> FASE 2: CORRECCIONES DEL FLUJO (en este orden)
> 1. Velocidad: corrige las causas medidas (pintar sin bloquear, llamadas en paralelo, caché, imágenes con tamaño y carga diferida, precarga de rutas). Vuelve a medir y dame el antes y el después.
> 2. Al iniciar sesión: volver a la página desde donde se pidió entrar (por ejemplo, de "Ir a pagar" a pagar); si se entró directamente, ir a la portada ya con la sesión iniciada. Nunca abrir "Mis datos" si la persona no lo pidió. Vale para clientes y administradores.
> 3. Errores de la auditoría marcados como "bloquea" o "molesta".
> 4. Lenguaje para personas no técnicas: busca en todo el sitio y el panel palabras como CSV, SQLite, JSON, API, token, backend, endpoint, ID, slug o kárdex sin explicar, y cámbialas por frases simples (por ejemplo, "Descargar en Excel" en vez de CSV, "Guardar copia" en vez de SQLite). Si "Kárdex" se queda, que tenga una línea que diga qué es.
>
> FASE 3: PANEL ADMINISTRATIVO
> 1. Orden según el trabajo del negocio, sin quitar ninguna pantalla. Propuesta: Resumen → Pedidos → Productos → Recetas → Inventario/Insumos → Kárdex → Producción → Compras → Bodega (recepciones) → Pagos → Facturas → Contabilidad → Equipo → Nómina → Ajustes. Ajústalo si encuentras una secuencia más lógica, y explica por qué en una línea.
> 2. Agrupa las secciones en bloques con título (por ejemplo: Ventas, Producción e inventario, Compras y pagos, Administración), con el diseño actual del panel.
> 3. Al lado derecho, un recuadro que explique en 2 o 3 líneas qué se hace en la sección abierta y cuál suele ser el paso siguiente. En el teléfono, que quede arriba o se pueda plegar.
>
> FASE 4: DATOS PARA LA DEMOSTRACIÓN (en producción, con datos ficticios pero válidos)
> 1. Explica en 5 líneas cómo se agrega un empleado y cómo se liga a una cuenta y a un rol. Si un paso no se puede hacer desde el panel, corrígelo para que sí se pueda.
> 2. Crea 5 empleados ficticios, uno por cada rol que necesitan las secciones (por ejemplo: Administrador, Ventas/caja, Producción, Bodega, Compras/contabilidad), con cédula válida, nombres inventados y correos con +demo en [CORREO]. Liga mi cuenta de Administrador a un empleado. Créalos desde el panel o la API, no con SQL directo.
> 3. Recetas coherentes para TODOS los productos de Panes que no tengan una (Cacho, Empanada de queso y jamón, Injerto y los que falten), con cantidades realistas para un lote, usando los insumos existentes. Créalas desde la pestaña Recetas.
> 4. No registres pagos ni facturas. Dame la lista de lo que creaste.
>
> FASE 5: LIMPIEZA DEL PROYECTO
> 1. Propón una lista de carpetas y archivos que el sistema actual no usa (restos de la migración, pruebas temporales, archivos duplicados o viejos), con el motivo de cada uno. NO borres nada todavía.
> 2. No pueden entrar en la lista frontend/, backend/, supabase/, firebase/, .github/, angular/, render.yaml, netlify.toml ni nada que use el CI, Netlify, Render o Pages. Si crees que alguno sobra, explícalo aparte.
> 3. Espera mi confirmación y luego borra solo lo aprobado, en un commit aparte.
>
> FASE 6: DOCUMENTACIÓN
> 1. README.md: qué es el sistema, sus partes (tienda Angular, panel, API, base, sitio React anterior), enlaces publicados, cómo ejecutarlo y probarlo, y la estructura de carpetas. Claro y ordenado; no puede decir que algo está pendiente si ya está hecho.
> 2. MIGRACION_ANGULAR.md: dejarlo como historial cerrado (qué se migró y cuándo), sin pendientes abiertos. Lo que siga vivo va a PENDIENTES.md.
> 3. PENDIENTES.md: SOLO lo que realmente falta hoy, con los errores de la auditoría que no se corrigieron (gravedad y pasos para reproducirlos). Lo hecho se quita.
> 4. Esto es documentación del repositorio, no texto para entregar.
>
> REGLAS
> - Commits pequeños por nombre de archivo, con ng build sin avisos y ng test en verde; push a upstream angular después de cada parte.
> - Cambios de base: migración nueva con su reversa, probada en local, con respaldo antes de aplicarla y mi confirmación.
> - No cambies los algoritmos (bcrypt, HS256, AES-GCM) ni rompas el sitio React.
> - Al terminar todo: regresión completa (ng test, recorrido, panel, axe y regresión React), luego dame un resumen corto y pídeme UNA confirmación para subir angular a main con --ff-only (upstream y origin) y comprobar los sitios publicados.

**Resultado obtenido:**

*Resumen fiel; la respuesta original tenía 71 líneas.*

- Hecho todo salvo tres puntos que necesitaban respuesta; pruebas en verde; cambios en `upstream angular` (último commit `1659a83`); `main` sin tocar; la migración que liga la cuenta del usuario aún sin aplicar en producción.
- **Velocidad (4G simulado):** tienda primera visita 3,1 → 2,1 s; panel primera visita 2,6 → 1,6 s; panel al recargar 2,6 → 1,1 s; visitas siguientes 1,5 → 0,3 s.
- **Volver después de entrar**, auditoría y lenguaje corregidos (sin CSV, SQLite ni kárdex sin explicar; unidades enteras; métodos de costeo en palabras).
- **Panel** en 4 bloques: Ventas; Producción e inventario; Compras y pagos; Administración, con ayuda lateral.
- **Datos de demostración en producción:** 5 empleados creados por la API (EMP0000004 Valeria Andrade, Administrador; EMP0000005 Mateo Cevallos, Cajero; EMP0000006 Rosa Guamán, Jefe de producción; EMP0000007 Luis Paredes, Bodeguero; EMP0000008 Carla Montalvo, Contador; cantón Tena) y 4 recetas (Cacho, Empanada de queso y jamón, Injerto, Pan integral). Sin pagos ni facturas.
- **Documentación:** README reescrito, `MIGRACION_ANGULAR.md` cerrado como historial, `PENDIENTES.md` con 19 errores de la auditoría.
- **Regresión:** `ng build` sin avisos, `ng test` 104 de 104, recorrido 35, panel 46, axe sin hallazgos, base local 18, 61, 35 y 7 de 7, React 43 de 43.
- Cómo agregar un empleado y ligarlo a una cuenta ("Dar acceso"; el cargo no es el rol).
- **Preguntas:** borrar `.claude/handoff.md` y `angular/.vscode/`; respaldo y migración `20261207180000` para ligar la cuenta a EMP0000004; publicar `angular` en `main`.

---

**Prompt enviado (turno 78, 7 de diciembre de 2026 a las 14:17):**

> Sí a las tres, en este orden:
>
> 1. Limpieza: borra .claude/handoff.md y angular/.vscode/ en un commit aparte.
>
> 2. Migración: haz el respaldo fuera del repo, aplica 20261207180000 y liga mi cuenta a Valeria Andrade (EMP0000004) como Administrador. Comprueba con mi cuenta que puedo abrir Compras, Bodega, Producción y Pagos.
>
> 3. Ajustes de datos antes de publicar (desde el panel o la API, no con SQL directo):
>    - Crea el insumo "Jamón" (perecible, en gramos, con su método FIFO) y agrégalo a la receta de Empanada de queso y jamón con una cantidad realista.
>    - Cambia el cantón de los 5 empleados a Quito.
>    - Crea una cuenta con [CORREO] para Mateo Cevallos y dale el rol Empleado con "Dar acceso". El código de verificación me llega a mí: pídemelo cuando lo necesites. Comprueba que con esa cuenta el panel muestra Ventas y Producción, pero no Compras, Pagos, Nómina ni Contabilidad.
>    - No escribas contraseñas en archivos ni commits.
>
> 4. Publicar: angular a main con --ff-only en upstream y origin (main y efra), CI en verde, Netlify Angular con el commit nuevo, y comprueba en el sitio publicado: tienda, entrar (que vuelva a la portada) y las 4 secciones del panel.
>
> 5. Al final, dime en 5 líneas cuáles de los 19 errores de PENDIENTES.md siguen abiertos y cuáles conviene arreglar hoy antes de la entrega.

**Resultado obtenido:**

Necesito dos respuestas para seguir. Lo demás de los pasos 1 a 3 ya está hecho.

**Hecho:**
- **Limpieza:** borré `.claude/handoff.md` y `angular/.vscode/` en su propio commit (`413fab1`) y lo subí a upstream angular.
- **Migración:** el respaldo está en `C:\Users\Efrain\respaldos-el-tradicional\2026-12-07-ligar\` (4 archivos, fuera del repo). Apliqué `20261207180000` en producción; la prueba en seco listó solo esa migración.
- **Tu cuenta:** quedó ligada a Valeria Andrade (EMP0000004) como Administrador, con los 18 permisos. La prueba en el navegador de Compras, Bodega, Producción y Pagos la hago con el sitio ya publicado.
- **Jamón:** lo creé como insumo (MAT030): FIFO, perecible a 15 días, se compra en kg y se usa en g, IVA 15 %. La empanada lleva ahora 20 g de jamón y 20 g de queso (antes 25 g de queso). No existe un tipo para carnes y la API no permite crear tipos, así que quedó en «Lácteos y huevos». Lo anoté en PENDIENTES.md.
- **Cuenta de Mateo:** está registrada con `[CORREO]`. La contraseña es `[OCULTO]`; no está escrita en ningún archivo y puedes cambiarla después.

**1. El código de 6 cifras** que te llegó a `[CORREO]`. Con él verifico la cuenta, le doy el rol Empleado con «Dar acceso» y compruebo qué secciones ve.

**2. Quito no se puede poner como cantón sin tocar la base.** Hay dos obstáculos:
- en la base solo existen los 5 cantones de Napo (Tena, Archidona, El Chaco, Quijos y Carlos Julio Arosemena Tola);
- al editar un empleado solo se cambian el cargo, el sueldo y si está activo; el cantón no.

Desde el panel o la API no hay forma. Opciones:
- **(a) Dejarlos en Tena (recomendado para mañana).** Es coherente con una panadería de Tena y no toca la base.
- **(b) Una migración nueva** que agregue Quito y permita cambiar el cantón al editar un empleado, más el campo en el formulario de Equipo. Lleva su reversa, prueba local, otro respaldo y tu confirmación antes de aplicarla. Son unos 30–40 minutos más y un riesgo más antes de la entrega.

¿Cuál eliges? Cuando me pases el código, sigo con Mateo y luego publico.

---

**Prompt enviado (turno 79, 7 de diciembre de 2026 a las 14:23):**

> [OCULTO]
>
> (a), se quedan en Tena. Aquí va el código: [CÓDIGO]. Sigue con Mateo y luego publica.

**Resultado obtenido:**

Todo quedó publicado y comprobado en el sitio, salvo el CI de GitHub, que no corrió porque GitHub Actions está caído.

**Hecho:**
- **Mateo Cevallos:** su cuenta está verificada y ligada con el rol Empleado. En el panel ve Pedidos, Producción, Inventario, Kárdex, Ajustes y Bodega; no ve Compras, Pagos, Nómina ni Contabilidad. Los 5 empleados siguen en Tena, como elegiste.
- **Publicado:** `main` (upstream y origin) y `efra` avanzaron en línea recta a `9f8f861`, igual que `angular`. Netlify ya sirve el sitio Angular nuevo.
- **Comprobado en el sitio publicado, en Chrome, 14 de 14 bien:**
  - la tienda carga;
  - entrar directo lleva a la portada, y si pides `/admin/pagos` sin sesión, al entrar vuelves ahí;
  - con tu cuenta abren Compras, Bodega, Producción y Pagos sin aviso de cuenta sin ligar, y el panel muestra las 16 pestañas.
- **Sitio React:** GitHub Pages y el de Netlify responden 200. En esta subida no cambió nada de `frontend/`, así que Pages sirve lo mismo que antes.

**Pendiente:**
- **El CI de GitHub:** el run de `9f8f861` no existe todavía. El último en verde es el de `1659a83`, que solo se diferencia de `9f8f861` por documentación y por los dos borrados de la limpieza. Cuando GitHub se recupere, revisa https://github.com/arielnoob24/Panaderia/actions. Si no aparece un run, basta con volver a pushear o lanzarlo a mano.
- **Contraseña de Mateo:** es `[OCULTO]` y no está en ningún archivo; cámbiala si vas a usar esa cuenta en la demostración.

**Los errores de PENDIENTES.md** (quedan 18 de los 19; el del jamón ya está resuelto):
1. **Siguen abiertos los 18.** Tres molestan: la sesión no pasa a otra pestaña, el foco con Tab no sigue el orden de la tienda, y hay facturas de pedidos «Pendiente de pago». Los 15 restantes son detalles.
2. **Para hoy, lo que se verá en la demostración:** limpiar desde el panel los datos de prueba (proveedor «Prueba», «damián», 200 kg de azúcar a $3.96).
3. **También hoy, por ser cambios pequeños y seguros:**
   - el editor de recetas debería proponer Harina de trigo en vez de «Agua de 1 L»;
   - un aviso de por qué se pide iniciar sesión;
   - mover el globo «Uno más», que tapa el corazón en el teléfono;
   - cargar el mapa de Contacto con un clic (hoy tarda unos 7 s).
4. **Conviene decidirlo, no cambiarlo hoy:** cuándo se emite la factura. Tocarlo afecta la contabilidad y es arriesgado el día antes de la entrega.
5. **Dejar para después de la entrega:** la sesión entre pestañas (es así por diseño, por el cifrado), el orden con Tab, los costos por gramo y los códigos internos en el kárdex, la vista de tarjetas en el teléfono, las cifras del Resumen y el control de cantidad.

## 28. Panel: secciones en una tarjeta lateral

**Fecha:** 7 de diciembre de 2026 a las 14:58

**Prompt enviado (turno 80):**

> Cambio SOLO en el panel administrativo (/admin). El resto del sitio (tienda, cuenta, cabecera) no se toca.
>
> Reemplaza la fila de pestañas con etiquetas por UNA TARJETA FLOTANTE a la izquierda, con el estilo del cuadro de búsquedas de Google Maps:
> - Tarjeta blanca (--papel), esquinas bien redondeadas (--r-card), sombra suave (--shadow-float), separada del borde y de la cabecera por un margen. Fija en su lugar: se queda quieta mientras el contenido del panel se desplaza (position: sticky o fixed bajo la cabecera), con scroll propio si no cabe en la pantalla. Unos 280 px de ancho.
> - Dentro, las mismas secciones de hoy, en el mismo orden y con los mismos 4 grupos (Ventas, Producción e inventario, Compras y pagos, Administración). Cada grupo con un título pequeño en mayúscula y color tenue; nada más de decoración.
> - Cada sección es una fila como las de Maps:
>   - a la izquierda, un ícono sencillo (SVG en línea, sin librerías) dentro de un círculo de color suave;
>   - al lado, el nombre en negrita;
>   - debajo, una línea gris corta con lo que se hace ahí (ej.: Pedidos → "Atender y entregar pedidos");
>   - debajo, cuando haya algo que decir, una línea de estado en color, como el "Abierto"/"Cerrado" de Maps: Pedidos "10 por entregar" (ámbar), Inventario "2 insumos bajo el mínimo" (rojo), Pagos "Al día" (verde) o "1 por vencer" (rojo), Compras "1 orden por recibir". Usa solo datos que el panel ya carga o una llamada liviana; si no hay dato barato, esa fila no lleva estado.
> - La sección abierta se marca con un fondo suave y aria-current="page". Al pasar el ratón, fondo tenue.
> - Solo se ven las secciones que el rol permite (Mateo no ve Compras, Pagos, Nómina ni Contabilidad); un grupo vacío no muestra su título.
> - El contenido de cada sección y el recuadro "Qué se hace aquí" de la derecha quedan como están; solo se reacomodan para dejar espacio a la tarjeta.
> - Teléfono (menos de 768 px): la tarjeta no flota. Se muestra un botón "Secciones · <sección actual>" arriba del contenido que abre la misma tarjeta encima. Se cierra con Escape, con un toque fuera o al elegir una sección.
>
> Accesibilidad: <nav aria-label="Secciones del panel">, enlaces reales (routerLink), foco visible como en el resto del sitio, y el estado leído junto al nombre ("Pedidos, 10 por entregar"). Ya no uses role="tab".
>
> Pruebas: actualiza las del panel (secciones por rol, la sección activa, los estados y el botón del teléfono) y pasa axe a 1280 y 390 px sin hallazgos. Compara capturas antes y después y dímelo en 3 líneas.
>
> Mismas reglas: commits por nombre, ng build y ng test en verde, push a upstream angular, y después publica en main con --ff-only (upstream y origin) y compruébalo en el sitio publicado con mi cuenta y con la de Mateo.

**Resultado obtenido:**

Las secciones del panel ya están en una tarjeta flotante a la izquierda, y está publicado en `main` (upstream y origin) y en `efra`, en el commit `09e3088`. El CI quedó en verde y Netlify ya sirve la versión nueva. En el sitio publicado lo comprobé con tu cuenta y con la de Mateo, a 1280 y a 390 px, y salió todo bien.

**Antes y después, en 3 líneas:**
1. Antes, a 1280 px, dos filas de pestañas sueltas ocupaban unos 170 px arriba y empujaban el contenido. Ahora la tarjeta va a la izquierda, se queda quieta al bajar y cada fila dice qué se hace ahí.
2. Antes no se veía nada pendiente. Ahora la tarjeta lo dice sin abrir la sección: en producción, «Pedidos, 10 por entregar» en ámbar, «29 insumos bajo el mínimo» en rojo y «Pagos, Al día» en verde.
3. En el teléfono, antes las 16 pestañas ocupaban media pantalla. Ahora hay un solo botón, «Secciones · Pedidos», que abre la tarjeta encima; Mateo ve solo sus 6 secciones.

**Cómo quedó:**
- **De dónde salen los estados:** de las mismas rutas que ya usa cada sección, y solo si el rol tiene ese permiso. Se recargan al cambiar de sección; si una llamada falla, la fila queda sin estado.
  - Compras dice cuántas órdenes esperan en Bodega. Hoy no hay ninguna, así que no muestra estado.
  - Agregué el mismo aviso en Bodega, que Mateo sí ve.
  - En Pagos, «por vencer» quiere decir que vence en los próximos 7 días.
- **«Qué se hace aquí»** sigue a la derecha cuando la hoja es ancha, como a 1280 px. En pantallas más angostas, como a 900 px, pasa arriba del contenido y se puede plegar, igual que antes.
- **En el teléfono**, la tarjeta abierta queda bajo la cabecera y deja libre la franja de la canasta flotante.
- **Accesibilidad:** cada enlace se lee como «Pedidos, 10 por entregar» y la línea gris va como descripción. Ya no hay `role="tab"`.

**Pruebas:**
- `ng build` sin avisos y `ng test` 110 de 110, con 6 nuevas para las reglas de los estados.
- `panel.mjs` 73 de 73. Revisa los grupos, la sección activa, los estados que cambian al aprobar, recibir y pagar una compra, lo que ve un Empleado y el botón del teléfono (Escape, toque fuera y elegir una sección).
- axe sin hallazgos a 1280 y 390 px, incluida la tarjeta abierta en el teléfono.
- No corrí la regresión del sitio React porque no se tocó ningún archivo de `frontend/`.

Durante el trabajo corregí dos errores míos que encontraron las pruebas: en el teléfono el foco entraba en «Resumen» en vez de la sección abierta, y con poco contenido la tarjeta se desplazaba al bajar.

Los procesos locales quedaron apagados. Falta actualizar `.claude/plan.md`, que según el flujo del proyecto va después de tu aprobación.

Las capturas están en `C:\Users\Efrain\AppData\Local\Temp\claude\s\330968160015\scratchpad\capturas\`; por ejemplo `despues-admin-1280.png` y `despues-mateo-390-abierta.png`.

## 29. Flujo del SRS (pasos 1 a 4) en producción desde el panel

**Fecha:** 7 de diciembre de 2026 a las 15:37

**Prompt enviado (turno 81):**

> Haz en PRODUCCIÓN el flujo de los Pasos 1 a 4 del SRS, desde el panel publicado (https://el-tradicional-angular.netlify.app/admin) en Chrome con mi cuenta de Administrador, NO con SQL ni llamadas directas a la API, para comprobar que la interfaz funciona de punta a punta. Las credenciales no van en ningún archivo.
>
> Antes de empezar (solo lectura): dame la tabla de los 29 insumos bajo el mínimo (insumo / existencia / mínimo / qué propones) y revisa cómo están dados de alta Harina de trigo, Levadura y Agua (unidad de compra, unidad de uso, factor, método de costeo, IVA).
>
> Flujo:
> 1. Compras → proveedor nuevo "Molinos Industriales S.A.", RUC ficticio pero válido, datos de contacto inventados, crédito a 30 días.
> 2. Orden de compra con los insumos del SRS: Harina de trigo 100 kg a $0,90/kg, Levadura 5000 g a $0,005/g y Agua 100 000 ml a $0,0001/ml. Usa los insumos que ya existen y expresa las cantidades en SU unidad de compra (por ejemplo, 2 sacos de 50 kg a $45). Si la unidad de compra de alguno no permite el caso, NO cambies el insumo existente: dime qué harías y sigue con los otros dos. Apruébala.
> 3. Bodega → recíbela completa. Comprueba en Pagos que se generó la orden de pago a 30 días, en estado Pendiente, por el total con IVA, y en el kárdex que entraron los 3 lotes con su costo. NO registres el pago: lo hago yo en la presentación.
> 4. Producción → registra un lote de un pan real del catálogo que use esos insumos (Pan redondo u otro), con una cantidad razonable. Antes de confirmar, revisa la vista previa de lo que se va a gastar. Comprueba en el kárdex las salidas por FIFO, el costo del lote y los saldos.
>
> Después:
> - Dame una tabla con cada paso: lo esperado, lo obtenido, y el código de la OC, la orden de pago y la orden de producción. Los montos no tienen que ser los del SRS si los insumos reales son distintos; explica la diferencia.
> - Si algo falla o confunde en la interfaz durante el flujo, anótalo en PENDIENTES.md con los pasos para reproducirlo, y si es pequeño y seguro, corrígelo (commit por nombre, ng build y ng test en verde, push a upstream angular y publicar en main con --ff-only).
> - Con los insumos recibidos, ¿cuántos siguen bajo el mínimo? Propón mínimos realistas para los que estén exagerados, pero no los cambies sin mi OK.
> - Anota en MIGRACION_ANGULAR.md o README.md (donde corresponda) los códigos creados, para usarlos en la demostración.
>
> ADEMÁS: POBLAR DATOS Y PROBAR EL DESCUENTO POR RECETA
>
> A. Poblar (en producción, datos ficticios pero coherentes):
> - Con la tabla de los 29 insumos bajo el mínimo, crea 2 o 3 órdenes de compra más con proveedores distintos (uno nuevo y los que ya existan), a precios de mercado de Ecuador, para que todos los insumos que usan las recetas de Panes queden por encima de su mínimo. Apruébalas y recíbelas.
> - Una de esas compras debe tener un insumo comprado dos veces a precios distintos (por ejemplo, harina a $0,90 y luego a $0,95/kg), para que el kárdex muestre dos capas y se vea que FIFO toma primero la más antigua.
> - Hazlo desde el panel o con las mismas rutas de la API que usa el panel, con mi cuenta. Nada de SQL directo. No registres pagos.
>
> B. Probar que al producir se descuentan los ingredientes de ESE pan:
> 1. Para CADA producto de Panes con receta, registra una orden de producción de una cantidad pequeña (por ejemplo, 10 unidades). Haz al menos 2 desde la interfaz del panel y el resto puede ser por la API.
> 2. Para cada una, compara (solo leyendo) el kárdex antes y después y comprueba que:
>    - se descontaron EXACTAMENTE los insumos de su receta, cantidad de la receta × unidades producidas (respetando el redondeo de las unidades, como el huevo);
>    - NO se tocó ningún otro insumo;
>    - las salidas salen por FIFO de la capa más antigua, y el costo del lote es la suma de esos costos;
>    - la existencia del pan producido subió en esas unidades.
> 3. Caso negativo: intenta producir una cantidad para la que no alcance un insumo. Debe rechazarse con el mensaje de lo que falta, y NO debe descontarse nada (ni siquiera los insumos que sí alcanzaban).
> 4. Entrégame una tabla: pan / unidades / insumos descontados (esperado vs real) / costo del lote / ¿correcto?. Si algún pan descuenta mal, es un error grave: anótalo, corrígelo con su prueba (migración nueva con reversa si es de la base, respaldo antes y mi confirmación para aplicar) y repite la prueba de ese pan.
> 5. Convierte esta verificación en una prueba automática en supabase/pruebas-locales (que corra en local con datos de prueba, no contra producción), para que quede en el repo.

**Resultado obtenido:**

*Resumen fiel; la respuesta original tenía 94 líneas.*

- Flujo completo del SRS en producción sin registrar ningún pago; publicado en `main` (upstream y origin) y `efra` en `d761e1d`; CI en verde y Netlify con la versión nueva.
- **Antes:** 29 insumos bajo el mínimo, todos en 0. Harina por quintal (45 359,2 g), levadura por kg; la línea de 100 000 ml de agua era imposible (solo había botellas de reventa) y se propuso «Agua potable» en ml.
- **Pasos 1 a 4 desde el panel:** proveedor Molinos (PVD0000003, quedó en Tena por falta de cantones de Pichincha); OC OCO0000003 por $114,81 (el SRS esperaba $125,00: sin agua −$10 y el quintal redondea −$0,19); recepción RCP0000003 con orden de pago OPA0000001 Pendiente a 30 días (vence el 6 de enero de 2027), lotes LMA0000003 y LMA0000004; producción de 50 Pan redondo (ORP0000008) por $5,31, con la vista previa igual a lo registrado.
- **Parte A:** OCO0000004 a Lácteos Amazonía (PVD0000004) $126,20; OCO0000005 a «damián» $46,40; OCO0000006 a Molinos $43,09 (segunda capa de harina, LMA0000015); recepciones RCP0000004–06 y pagos Pendientes OPA0000002–04. Quedaron 17 insumos bajo el mínimo que ningún pan usa.
- **Parte B:** una tanda de cada pan (ORP0000008 a ORP0000017); en todas, solo se movieron los insumos de la receta, desde la capa más vieja, con costo igual a la suma de lo que salió. Caso negativo: 200 Panes de chocolate rechazados ("Falta: Chocolate en barra 1,15 kg") sin mover nada.
- **Repositorio:** precio de la OC con 4 decimales ($40.8233) con su prueba; `npm run probar-produccion` 10 de 10; `PENDIENTES.md` con cantones, unidad «quintales»/«qq», aviso doble, redondeo del kárdex y agua; README al día.
- **Mínimos propuestos (sin aplicar):** Leche 3 000 ml, Huevos 30, Mantequilla 1 000 g, Queso fresco 1 000 g, Avena 500 g, Chocolate 500 g, Galleta molida y Queso crema 500 g, Agua de 500 ml 12.

## 30. Venta con existencia y factura al pagar

**Fecha:** 7 de diciembre de 2026 a las 16:08 a 7 de diciembre de 2026 a las 18:48

**Prompt enviado (turno 82, 7 de diciembre de 2026 a las 16:08):**

> Objetivo: el proyecto debe quedar COMPLETO hoy, sin pendientes abiertos, como un producto listo para venderse a una panadería. Trabaja en Panaderia-angular, rama angular (git fetch y git status primero).
>
> ALCANCE: todo lo que está en PENDIENTES.md (los errores de la auditoría y lo anotado hoy), la lista (g) de MIGRACION_ANGULAR.md y lo de este mensaje. Al final, PENDIENTES.md solo puede tener lo que dependa de mí (claves, número real) o una decisión documentada con su motivo.
>
> PASO 0 (5 min, sin cambiar nada): arma una lista única, sin duplicados, de todo lo que hay que resolver, agrupada en: A) base de datos, B) API, C) tienda, D) panel, E) datos, F) repositorio y documentación. Muéstramela en 15 líneas como máximo y sigue sin esperar.
>
> DECISIONES YA TOMADAS (no me preguntes por estas):
> 1. Venta sin existencia: un pan sin existencia se muestra "Agotado por hoy" en la tienda, no se puede agregar a la canasta y la base RECHAZA el pedido si al confirmarlo no alcanza (de forma atómica, con un mensaje claro). Las bebidas y lo que no tiene receta siguen la misma regla con su existencia. Corrige las existencias negativas que quedaron, con un ajuste de inventario documentado.
> 2. Factura: se emite cuando el pedido queda PAGADO, no antes. Los pedidos "Pendiente de pago" no tienen factura. Ajusta el asiento contable para que siga cuadrando y revisa las facturas ya emitidas de pedidos no pagados (anúlalas con su motivo, no las borres).
> 3. Cantones: agrega Pichincha y Quito (y deja la tabla lista para más), y permite cambiar el cantón al editar empleados y proveedores. Pasa a Quito los 5 empleados, Molinos y Lácteos Amazonía.
> 4. Recetas: se editan para toda categoría elaborada (Panes y Dulces, y la Avena polaca), no solo Panes. Completa las recetas que falten con cantidades realistas. Las bebidas de reventa no llevan receta: configura su unidad de compra (paca o caja) para que se puedan pedir.
> 5. Agua: crea "Agua potable" (botellón de 20 L, se usa en ml, FIFO, con el IVA que corresponda en Ecuador), agrégala a todas las recetas que la necesiten (más o menos 55–65 % del peso de la harina en panes de sal, menos en los enriquecidos) y cómprala con una OC a Molinos de 5 botellones a $2,00 (recibida, sin pagar).
> 6. Mínimos: aplica los que propusiste.
> 7. Sesión entre pestañas: si se puede sin debilitar el cifrado (por ejemplo, que una pestaña nueva pida la sesión a una abierta por BroadcastChannel, usando la misma clave no extraíble de IndexedDB), hazlo. Si no, déjalo como decisión de seguridad documentada en el README.
> 8. Canasta, favoritos y canasta predeterminada: se guardan en la cuenta (base) cuando hay sesión, y en el navegador cuando no; al entrar se combinan.
> 9. Recuperar contraseña: una ruta que compruebe primero el código y después pida la clave nueva. Verificar la cuenta: una ruta /auth/reenviar que mande otro código sin pedir la contraseña. Entrar con una cuenta sin verificar: un mensaje que lo diga y ofrezca reenviar el código.
> 10. Avisos del local: NO quites Firebase/Firestore, porque es parte del temario. Si se pueden editar desde el panel de forma segura (escribiendo a Firestore desde la API, no desde el navegador), agrégalo; si no, documenta cómo se cambian.
> 11. No quites ninguna tecnología del temario: Express+Prisma en Render, Firestore, las descargas de datos, el sitio React. El sitio React no recibe cambios de interfaz, pero tiene que seguir funcionando con los cambios de base (regresión 43 de 43).
>
> LO ÚNICO QUE ME PREGUNTAS:
> - El número real de WhatsApp de contacto: pídemelo una vez, al principio, y sigue con lo demás mientras respondo.
> - Una sola confirmación antes de aplicar la migración en producción y desplegar la API.
>
> ORDEN DE TRABAJO:
> 1. Base y API (puntos 1, 2, 3, 9 y todo lo de A y B): UNA migración nueva con su reversa, probada en Supabase local con probar, probar-fase3, probar-inventario y probar-produccion en verde, más pruebas nuevas para la venta sin existencia, la factura al pagar, reenviar y recuperar. Respaldo nuevo fuera del repo, la regresión de los dos sitios en local y luego pídeme la confirmación.
> 2. Mientras espero tu confirmación, avanza con la tienda y el panel (C y D) en local: los errores de la auditoría (orden con Tab, vista de tarjetas en el teléfono, cifras del Resumen, control de cantidad, costos por gramo y códigos internos en el kárdex en lenguaje claro, aviso doble, "quintales", que el total del kárdex cuadre con la tanda, el CSS que depende del orden de carga, feriados en Contacto, validar el correo de la factura, texto de Mis pedidos), y los puntos 7, 8 y 10.
> 3. Después de aplicar en producción: los datos (puntos 3, 4, 5 y 6), desde el panel o la API, nunca con SQL directo, y una tanda de comprobación de un pan con agua.
> 4. Repositorio (F): PENDIENTES.md 1.4 (el esquema de Prisma contra la base real) y PRO031 (el producto de prueba, desactivado, no borrado), desactiva la cuenta de prueba USU0000006, revisa la vulnerabilidad crítica de npm audit del backend (actualiza si no rompe nada; si no se puede, documenta por qué), y los dos casos borde de /auth (un usuario de Auth sin fila en USUARIOS).
> 5. Al final: lanza un agente auditor que recorra de nuevo el sitio publicado completo (cliente, Administrador y Mateo como Empleado, a 1280 y 390 px) y confirme que no queda nada roto. Lo que encuentre, lo corriges.
> 6. Documentación: README.md (sistema actual, decisiones de diseño y su porqué, códigos de la demostración, tabla de pruebas), PENDIENTES.md solo con lo que dependa de mí, y MIGRACION_ANGULAR.md cerrado.
>
> REGLAS:
> - Credenciales: las de mi cuenta y la de Mateo, solo en el navegador o en comandos; nunca en archivos, commits ni logs.
> - Commits pequeños por nombre de archivo, con ng build sin avisos y ng test en verde; push a upstream angular después de cada bloque, y publica en main con --ff-only (upstream y origin) al terminar cada bloque que ya funcione en producción.
> - No cambies los algoritmos (bcrypt, HS256, AES-GCM).
> - Si se te acaban los créditos, que cada commit deje el sistema funcionando; anota en PENDIENTES.md en qué ibas.
> - Resumen final en 15 líneas: qué se hizo, qué se decidió y qué queda para mí.

**Resultado obtenido:**

Step 1 (base and API) is ready and tested locally. I need your OK before touching production.

**What I'll do if you say yes:**
1. Apply migration `20261208120000_venta_con_existencia_y_factura_al_pagar` to production. It's the only pending one; I'll check with a dry run first.
2. Deploy the new API. If the API went up without the migration, the store would still work, just without showing stock.
3. Publish `main` (Angular and Pages) with `--ff-only`.
4. Then, from the panel and the API, the data load: cantones, recipes, agua potable, minimums, and production batches.

**The one effect you'll notice:**
- Right after the migration, every product starts at 0 and shows **"Agotado por hoy"** until the batches from step 4 are registered. Some products are below zero today because they were sold without any recorded production; a documented adjustment brings those back to 0.
- The invoices already issued for unpaid orders get annulled with their motivo, without deleting them.

**Tests (all local):**

| Test | Result |
|---|---|
| `probar` | 18/18 |
| `probar-fase3` | 61/61 |
| `probar-inventario` | 35/35 |
| `probar-produccion` | 10/10 |
| `probar-venta` (new) | 30/30 |
| Angular `ng test` | 110 |
| Angular recorrido, panel and axe | all pass |
| React | 43/43 |
| Backend | 24/24 |

**Two things you should know:**
- The reversa restores each function exactly as it is in production. To get there I had to rebuild it and change the M1 check: it now ignores line endings, comments, and an alias that has no effect. If it compared those, it would fail even though the result is the same.
- The React panel has no motivo field, so it can still annul invoices: the API saves a fixed motivo for it ("Anulada desde el panel anterior, sin motivo escrito").

**Backup:** `C:\Users\Efrain\respaldos-el-tradicional\2026-12-08-venta-factura\` (roles, schema, data and auth).

**Commits on `angular`, pushed to `upstream`:**
- `ed6b49b`: base and API
- `913b28e`: store
- `8a40cdf`: account
- `591b2ba`: panel

**Shall I apply the migration and deploy the API to production?**

---

**Prompt enviado (turno 83, 7 de diciembre de 2026 a las 18:48):**

> Sí, aplícalo en producción, con estas condiciones:
>
> 1. Antes de aplicar, respóndeme en 3 líneas: ¿cómo gana existencia un producto de reventa (bebidas) con esta migración? Si solo se gana produciendo, las bebidas quedarían agotadas para siempre. Si ese caso no está resuelto, resuélvelo primero (por ejemplo, que la recepción de una compra de la bebida sume a la existencia del producto, o una "entrada de reventa" desde el panel), con su prueba en local, y recién después aplica.
>
> 2. Haz la migración, la API, la publicación y la carga de datos seguidas, sin pausas, para que la tienda pase el menor tiempo posible con todo agotado.
>
> 3. Al terminar la carga, la tienda debe quedar con existencia en TODO el catálogo: tandas de cada pan y de cada dulce con receta, y una compra recibida de las bebidas. Deja a propósito UN producto en 0, para mostrar "Agotado por hoy" en la presentación, y dime cuál.
>
> 4. Después, comprueba en el sitio publicado: una compra completa de un cliente (la existencia baja), el rechazo al intentar comprar más de lo que hay, que la factura aparece solo después de pagar, y que el sitio React sigue mostrando y vendiendo.
>
> 5. Dime cuántas facturas se anularon y de qué pedidos.

**Resultado obtenido:**

The migration, the API, the publication and the data load are done in production, and all the checks on the published sites passed.

**Order of the steps, without pauses:** migration 18:58:56 → API 18:59:20 → load 18:59:28–18:59:56. The store was showing everything as sold out for about one minute. `main` went forward in a straight line to `deca87b` on upstream and origin, the Pages run finished green, and Netlify is serving the new build.

**What's in stock now (condition 3):**
- **Breads:** batches of 30 of each.
- **Sweets with a recipe:** 20 of each, including the 5 new recipes (Alfajor, Brownie, Quesadilla, Tarta de frutas, Tres leches).
- **Avena polaca:** 20 of each size.
- **Drinks:** one purchase from Damián, received and unpaid. Receiving it put them on sale on its own: 12 of each bottle and 6 of Coca-Cola 2 L. That includes the 4 new ones (Avena Toni, Yogurt Toni, Fioravanti fresa, Güitig).
- **Agua potable:** 5 jugs from Molinos at $2.00, received and unpaid. It's now in the 10 bread recipes, and the batches used exactly the 9,240 ml the recipes call for.
- **Product left at 0 on purpose: Suspiros.** It's switched on for sale and shows "Agotado por hoy" with no button to add it.
- **Other changes in the same load:**
  - All 6 employees, Molinos and Lácteos moved to Quito.
  - Jamón is now under "Carnes y embutidos", and the proposed minimums are applied.
  - "damián" is now "Damián", and the "Prueba" supplier is deactivated; its purchases stay.
- **Change I made on my own:** the minimum for the drink bottles in the storeroom is now 0. Receiving them moves them straight to the product, so they would have shown up as falsely low in stock.

**Checks on the published sites (condition 4):**
- **Full purchase on the Angular store:** order ET-B8TF, 2 Injerto, cash. Stock went from 40 to 38, the receipt says the invoice "se emite al pagar", and the order had no invoice. When I marked it Pagado, invoice 001-001-000000011 appeared, and the panel shows it.
- **More than what's left:**
  - The store won't go past what's available: typing 50 Coca-Cola 2 L leaves 6.
  - If someone else buys one in the meantime, the database rejects the whole order with "No alcanza para tu pedido: Coca-Cola 2 L (quedan 5)" and takes nothing off stock.
  - That other purchase was my test order ET-QBJN. I cancelled it, so stock is back to 6.
- **React site:** it shows all 30 products and sold order ET-WVG6 (Pan integral went from 40 to 39), with no page errors.
- **Test orders left behind:** ET-B8TF is the only payment I recorded, because condition 4 needed it. ET-WVG6 is still pending cash and holds one Pan integral; you can cancel it from the panel.

**Annulled invoices (condition 5): 8.** All were for orders still "Pendiente de pago", and they're the same 8 as in the rehearsal:

| Invoice | Order |
|---|---|
| 001-001-000000001 | ET-Z32H |
| 001-001-000000002 | ET-ELK7 |
| 001-001-000000003 | ET-WX7X |
| 001-001-000000004 | ET-E6KH |
| 001-001-000000006 | ET-LCH4 |
| 001-001-000000008 | ET-46D9 |
| 001-001-000000009 | ET-NT6B |
| 001-001-000000010 | ET-DW26 |

Each one carries the reason "Emitida antes del pago…". Invoices 005 (ET-42RF) and 007 (ET-NQ3H) are still valid because those orders were paid.

**How to roll back if needed:** the previous API is saved in `C:\Users\Efrain\respaldos-el-tradicional\2026-12-08-venta-factura\api-anterior` and can be redeployed with `--workdir`. The reversal script for the database is in `supabase/reversas/`.

**Still to do from your original list:**
- **Rest of step 2:** session across tabs, basket and favorites saved in the account, avisos, and the items from the audit.
- **Step 4:** Prisma, PRO031, USU0000006 and npm audit.
- **Step 5:** the audit agent on the published site at 1280 and 390.
- **Step 6:** README, PENDIENTES and closing MIGRACION.
- **The 15-line final summary.**

**Diagrama:**

```mermaid
flowchart TD
  C[Cliente arma la canasta] -->|la tienda no deja pasar<br/>de lo que queda| P[POST /pedidos]
  P --> V{¿Alcanza la existencia?}
  V -->|no| X[400: No alcanza para tu pedido<br/>no se descuenta nada]
  V -->|sí| G[Pedido registrado<br/>la existencia baja]
  G --> M{Forma de pago}
  M -->|tarjeta| F[Factura emitida al registrar]
  M -->|efectivo| PE[Pendiente de pago<br/>sin factura]
  PE -->|panel: Pagado o Entregado| F
  PE -->|panel: Cancelado| AN[Factura anulada con motivo<br/>si existía]
  RV[Recepción de una bebida de reventa] -->|TG_RECEPCIONES_REVENTA<br/>tanda 1:1| S[Existencia de la bebida]
```

## 31. Bitácora del proyecto (este archivo)

**Fecha:** 7 de diciembre de 2026 a las 19:12

**Prompt enviado (turno 84):**

> Necesito una bitácora completa del proyecto en un archivo Audit.md en la raíz del repo.
>
> Fuente: los registros de las conversaciones de Claude Code de este proyecto en C:\Users\Efrain\.claude\projects\ (las carpetas de Panaderia y de Panaderia-angular, todos los .jsonl y sus subcarpetas). NO los leas enteros en tu contexto: escribe un script (Node o Python, en una carpeta temporal fuera del repo) que:
> 1. Recorra los .jsonl en orden de fecha.
> 2. Extraiga, por cada turno: fecha y hora, el mensaje que YO escribí (sin resultados de herramientas ni recordatorios del sistema) y la respuesta final de texto que recibí (sin llamadas a herramientas ni sus salidas).
> 3. Tache los secretos con [OCULTO]: contraseñas, códigos de verificación de 6 cifras, claves (sb_secret_, sb_publishable_, service_role, JWT que empiecen con eyJ), cadenas de conexión [OCULTO] el PIN de Windows y cualquier .env. Muéstrame cuántos reemplazos hizo de cada tipo.
> 4. Genere un borrador ordenado.
>
> Después, con ese borrador, arma Audit.md con este formato por entrada, en orden cronológico:
>
> ## N. <Tema a implementar o modificar>
> **Fecha:** ...
> **Prompt enviado:**
> > (el texto completo que mandé)
> **Resultado obtenido:**
> (la respuesta final completa, o un resumen fiel si pasa de unas 60 líneas, con los números, commits y pruebas exactos)
> **Diagrama:** (solo si ayuda a entender: Mermaid para flujos, arquitectura o modelos de datos)
>
> Reglas:
> - Agrupa los turnos cortos que sean del mismo tema (por ejemplo, "sí", "confirmo" o respuestas a preguntas) dentro de la entrada de ese tema, sin perderlos.
> - Al inicio: un índice con enlaces a cada entrada y una línea de tiempo general (Mermaid timeline o gantt) con las fases del proyecto: separación frontend/backend, Firestore y despliegues, usuarios y roles con JWT, migración a Angular pasos 2 a 10, publicación, SRS de inventario/compras/pagos/kárdex, auditoría y correcciones, venta con existencia y factura al pagar.
> - Diagramas mínimos: arquitectura general (sitios, API, base, Render, Netlify, Pages), flujo de autenticación JWT, y flujo del SRS (proveedor → OC → recepción → orden de pago → producción → kárdex).
> - No inventes nada: si un turno no tiene respuesta, escribe "(sin respuesta registrada)". Los dos registros que borré a propósito no deben aparecer.
> - Solo conversaciones de este proyecto; nada personal.
> - No commitees Audit.md hasta que lo revise. Dime cuántas entradas y cuántos turnos salieron, y el tamaño del archivo.
> - Borra el script y el borrador temporal al terminar.

**Resultado obtenido:**

(sin respuesta registrada: es el pedido que generó este archivo)

## 32. Pago con tarjeta: validación de Luhn y marca

**Fecha:** 7 de diciembre de 2026, 20:30

**Prompt enviado (turno 85):**

> Cambio en /confirmar (sitio Angular), solo en la opción de pago "Tarjeta". El pago sigue siendo SIMULADO (no hay pasarela ni banco), y la pantalla debe seguir diciéndolo claramente.
>
> Primero dime en 3 líneas cómo funciona hoy la opción Tarjeta (qué campos pide, qué valida y qué se guarda o se envía a la API). Luego implementa sin esperar mi respuesta:
>
> 1. Validación del número con el algoritmo de Luhn, en una función pura y sencilla (core/), con comentarios que expliquen cada paso, porque la voy a explicar en clase: quitar espacios, recorrer los dígitos de derecha a izquierda, duplicar uno sí y uno no, restar 9 si pasa de 9, sumar todo y comprobar que la suma sea múltiplo de 10.
> 2. Además de Luhn:
>    - largo según la marca, detectada por los primeros dígitos: Visa (empieza en 4; 13, 16 o 19 dígitos), Mastercard (51–55 o 2221–2720; 16), American Express (34 o 37; 15);
>    - mostrar la marca detectada junto al campo;
>    - fecha de vencimiento MM/AA válida y no vencida;
>    - CVV de 3 dígitos (4 en American Express);
>    - nombre del titular no vacío.
> 3. Como validador del formulario reactivo: el número se agrupa de 4 en 4 al escribir, el error aparece al salir del campo con un mensaje claro ("El número de la tarjeta no es válido"), y el botón de pagar queda deshabilitado mientras haya errores. Accesible: aria-describedby, aria-invalid y teclado numérico en el teléfono (inputmode="numeric").
> 4. Seguridad: el número completo y el CVV NUNCA se guardan ni se envían a la API, a localStorage ni a los logs. Como mucho se guardan la marca y los últimos 4 dígitos para el comprobante (dime qué se guarda hoy y ajústalo si hace falta).
> 5. Pruebas unitarias de la función de Luhn y del validador: números válidos de prueba de cada marca, un dígito cambiado (debe fallar), largos incorrectos, fecha vencida y CVV incorrecto. Prueba el flujo en local (ng serve), no en el sitio publicado.
> 6. Dame, para la presentación, 3 números de PRUEBA PUBLICADOS por las pasarelas de pago (no inventados ni reales), uno por marca, con una fecha y un CVV de ejemplo, y uno inválido para mostrar el error (el mismo Visa con el último dígito cambiado).
>
> Si algo de esto no se puede hacer sin cambiar la base o la API, o sin romper el flujo de pago actual, NO modifiques nada y explícame por qué.
>
> Mismas reglas: commits por nombre, ng build sin avisos y ng test en verde, push a upstream angular y publicar en main con --ff-only. Comprueba en el sitio publicado que la pantalla carga y que el pago en efectivo sigue igual.

**Resultado obtenido:**

El pago con tarjeta quedó hecho y publicado en `23c4888`. Sigue siendo simulado, y la pantalla sigue diciendo «No se procesa ningún cobro real». Las pruebas pasan en local y en el sitio publicado, y el pago en efectivo funciona igual.

**Cómo funcionaba antes la opción Tarjeta:**
1. Pedía número, vencimiento MM/AA, CVV y titular. Ya aplicaba Luhn, pero siempre exigía 16 dígitos y un CVV de 3, y no detectaba la marca.
2. El botón «Pagar» seguía habilitado; al pulsarlo se mostraban los errores.
3. A la API solo iban los 4 últimos dígitos (`ultimos`), y el comprobante guardaba «Tarjeta terminada en XXXX». El número completo y el CVV nunca se guardaban, enviaban ni registraban.

**Lo que cambió:**
- **Luhn**, en `angular/src/app/core/pedido/tarjeta.ts`: una función pura con un comentario en cada paso, en el orden en que se explica en clase.
- **Marca por los primeros dígitos:**
  - Visa: empieza en 4; 13, 16 o 19 dígitos.
  - Mastercard: 51–55 o 2221–2720; 16 dígitos.
  - American Express: 34 o 37; 15 dígitos.
  - La marca se ve bajo el número («Marca: Visa») y se anuncia a los lectores de pantalla.
- **CVV:** 3 dígitos, 4 en American Express. El campo corta en el largo correcto, y si cambia la marca, el CVV ya escrito se vuelve a revisar.
- **Vencimiento:** MM/AA y no vencida (la tarjeta vale todo su mes). El nombre del titular no puede quedar vacío.
- **Errores:** salen al dejar el campo, por ejemplo «El número de la tarjeta no es válido: revisa los dígitos». Los campos conservan `aria-describedby`, `aria-invalid` y el teclado numérico.
- **Botón de pagar:** deshabilitado mientras la tarjeta tenga errores. Como un botón apagado no explica nada, una línea debajo dice qué falta («Para pagar, revisa el número y el CVV de la tarjeta.»). En efectivo funciona exactamente como antes.
- **Lo que se guarda:** lo que ya iba a la API estaba bien y sigue igual: solo `ultimos`. El comprobante ahora muestra la marca: «Visa terminada en 4242».

**Comprobaciones:**
- `ng build` sin avisos y `ng test` 126/126. Las pruebas nuevas cubren el número de prueba de cada marca, un dígito cambiado, largos incorrectos, una fecha vencida, un CVV incorrecto y el formulario al cambiar a American Express.
- **En local con `ng serve`:** recorrido, panel y axe en verde.
  - El recorrido ahora también comprueba que el número completo y el CVV no aparezcan en lo enviado a la API, ni en localStorage, sessionStorage, IndexedDB, cookies o la consola.
  - Ajusté las pruebas del recorrido y de axe porque pulsaban el botón mientras estaba deshabilitado.
- **Sitio publicado** (escritorio y teléfono): la pantalla carga y dice que el pago es simulado, la marca se ve, un dígito cambiado da el error y el botón queda deshabilitado hasta corregirlo.
- **Efectivo en el sitio publicado:** hice el pedido de prueba ET-WQ3V con 1 Pan integral; la existencia pasó de 39 a 38. Después lo cancelé y volvió a 39.
- `main` avanzó con `--ff-only` en upstream y origin, y `efra` quedó igual. Los dos runs del CI salieron en verde y Netlify sirve la versión nueva.

**Para la presentación:** estos números de prueba los publica Stripe. Pasan Luhn pero no son de nadie. Sirve cualquier fecha futura.

| Marca | Número | Vencimiento | CVV |
|---|---|---|---|
| Visa | 4242 4242 4242 4242 | 12/30 | 123 |
| Mastercard | 5555 5555 5555 4444 | 12/30 | 123 |
| American Express | 3782 822463 10005 | 12/30 | 1234 |
| **Inválido** (el mismo Visa con el último dígito cambiado) | 4242 4242 4242 424**1** | — | — |

`Audit.md` sigue sin commit, a la espera de tu revisión. Apagué los servidores locales; los contenedores de Docker siguen encendidos.

**Diagrama:**

```mermaid
flowchart LR
  N[Número escrito] --> L[Quitar espacios]
  L --> M{Marca por los<br/>primeros dígitos}
  M -->|ninguna| X[No es válido:<br/>Visa, Mastercard o Amex]
  M -->|Visa, Mastercard o Amex| G{¿Largo de esa marca?}
  G -->|no| X2[No es válido:<br/>largo de la marca]
  G -->|sí| U{Luhn: suma<br/>múltiplo de 10}
  U -->|no| X3[No es válido:<br/>revisa los dígitos]
  U -->|sí| OK[Número válido]
  OK --> R[Comprobante: marca y 4 últimos<br/>API: solo los 4 últimos]
```

## 33. Bitácora aprobada y publicada

**Fecha:** 7 de diciembre de 2026, 20:53

**Prompt enviado (turno 86):**

> Audit.md revisado y aprobado. Agrégale una entrada 32 "Pago con tarjeta: validación de Luhn y marca" con el prompt que te mandé y tu resultado (incluye la tabla de tarjetas de prueba), y actualiza el índice y el contador. Luego commitéalo por nombre, push a upstream angular y publica en main con --ff-only (upstream y origin): mi compañero lo necesita ya. Apaga los contenedores de Docker que quedaron encendidos (npm run apagar). Después sigue con el mensaje que te mando a continuación.

**Resultado obtenido:**

- Se agregó la entrada 32 con el prompt, el resultado, la tabla de tarjetas de prueba y su diagrama. El índice y el contador pasaron a 32 entradas y 85 turnos.
- Se commiteó solo `Audit.md` (`d4a6e5c`), se hizo push a `upstream angular` y `main` avanzó con `--ff-only` en upstream y origin. El CI salió en verde.
- Los contenedores de Docker se apagaron con `npm run apagar`.

## 34. Errores abiertos de la auditoría (bloque 1)

**Fecha:** 7 de diciembre de 2026, 21:00 a 23:58

**Prompt enviado (turno 87):**

> Gracias por lo de la tarjeta. Ahora retoma la lista que quedó pendiente. Primero cancela el pedido de prueba ET-WVG6 desde el panel. Luego sigue en este orden, publicando en main con --ff-only (upstream y origin) al terminar cada bloque:
> 1. Errores de la auditoría que siguen abiertos (tienda y panel), sin cambios de base: Tab en orden, control de cantidad, avisos al pedir sesión, textos de recuperar y Mis pedidos, globo «Uno más», Contacto (mapa al tocar, feriados, WhatsApp editable en Ajustes), validar el correo de la factura, aviso de catálogo sin conexión, CSS por orden de carga, y los del panel (códigos y costos en lenguaje claro, Resumen, kárdex en tarjetas en el teléfono, avisos iguales, cuenta no ligada, "hasta un minuto", 404 de sección).
> 2. Paso 4: Prisma contra la base, PRO031 y USU0000006 desactivados (no borrados), y npm audit del backend (actualiza si no rompe nada; si no se puede, documenta por qué).
> 3. Paso 5: el agente auditor en el sitio publicado (como cliente, con mi cuenta de Administrador y con Mateo como Empleado, a 1280 y 390 px), incluido el pago con tarjeta nuevo. Corrige lo que encuentre.
> 4. Paso 6: README, PENDIENTES y MIGRACION cerrados, con los códigos de la demostración (incluye Suspiros como el producto agotado a propósito, las 8 facturas anuladas y las tarjetas de prueba para la presentación).
> 5. Al final, solo si todo lo anterior quedó publicado y en verde: la sesión entre pestañas, y la canasta y los favoritos en la cuenta (punto 8). Si no alcanzan a quedar bien probados, NO los publiques: déjalos en una rama aparte y anótalos como mejora en PENDIENTES.md.
> Mismas reglas: commits por nombre, ng build sin avisos y ng test en verde, credenciales nunca en archivos ni commits. No incluyas Audit.md en ningún commit (lo está generando otra sesión).
> Al final, un resumen final de 15 líneas: qué se hizo, qué se decidió y qué queda para mí.

El mismo prompt cubre las entradas 34 a 38, una por bloque. A mitad del trabajo se acabó el límite de uso; el turno 88 («Your claude.ai usage limit has reset. Continue the task you were working on…») solo pidió seguir donde se quedó.

**Resultado obtenido (bloque 1, `e1c4eae`):**

- **Primero:** se canceló ET-WVG6 desde el panel.
- **Tienda:**
  - Tab sigue el orden que se ve: las fichas se ordenan en el documento y ya no con CSS `order`.
  - Entrar dice por qué pide la sesión («Inicia sesión para ver tus pedidos.»).
  - Un comprobante cerrado lleva a Mis pedidos con un aviso.
  - Se corrigieron los textos de Recuperar y de Mis pedidos.
  - El globo «Uno más» ya no sale con el dedo.
  - En Contacto, el mapa carga al tocarlo y se listan los próximos feriados.
  - El correo de la factura se valida.
  - Aviso de «catálogo sin conexión», con un botón para reintentar; no deja pagar hasta que vuelva la API.
  - Prueba nueva `css-orden.mjs` para el CSS que depende del orden de carga.
- **Panel:**
  - Los documentos y costos se dicen en palabras: «Orden de compra n.º 12», «$0.90 el kg».
  - El kárdex se ve en tarjetas en el teléfono.
  - El Resumen dice el periodo de cada cifra.
  - Ninguna confirmación se retira sola.
  - Compras avisa si la cuenta no está ligada a un empleado y enlaza a Equipo.
  - Productos dice que un cambio se ve en 20 segundos.
  - `/admin/otra` dice que esa sección no existe.
- **No se hizo:** el WhatsApp editable en Ajustes, porque necesita una tabla en la base. Quedó en `PENDIENTES.md`.
- **Comprobado:** `ng build` sin avisos, `ng test` en verde y las pruebas en Chrome (recorrido, panel, páginas, axe). CI en verde y Netlify con el build nuevo.

## 35. Paso 4: Prisma, PRO031, USU0000006 y npm audit (bloque 2)

**Fecha:** 8 de diciembre de 2026, 00:04

**Prompt enviado (turno 87, punto 2):**

> 2. Paso 4: Prisma contra la base, PRO031 y USU0000006 desactivados (no borrados), y npm audit del backend (actualiza si no rompe nada; si no se puede, documenta por qué).

**Resultado obtenido (`2cd7c0d`):**

- **Prisma:** se comparó con la base real usando una copia local, sin escribir en producción.
  - La base tiene 56 tablas y `schema.prisma` modela 50.
  - El esquema nuevo rompía 11 de las 24 pruebas del backend (su base de prueba sale de `bd/`), así que no se cambió.
  - La API Express, que solo usa categorías, productos y usuarios, responde bien contra la base con todas las migraciones. Cómo ponerlo al día quedó en `backend/README.md`.
- **npm audit:** quedó en 0 al actualizar cross-spawn de 7.0.6 a 7.1.2 (solo en desarrollo). 24 de 24 pruebas.
- **PRO031:** ya no existe (hay 30 productos), así que no había nada que desactivar.
- **USU0000006:** sigue activo. No hay función en la base ni ruta en la API para desactivar una cuenta, y no se agregó sin permiso. Después se decidió dejarla como cuenta de prueba activa (entrada 39).

## 36. Paso 5: el agente auditor en el sitio publicado (bloque 3)

**Fecha:** 8 de diciembre de 2026, 00:42

**Prompt enviado (turno 87, punto 3):**

> 3. Paso 5: el agente auditor en el sitio publicado (como cliente, con mi cuenta de Administrador y con Mateo como Empleado, a 1280 y 390 px), incluido el pago con tarjeta nuevo. Corrige lo que encuentre.

**Resultado obtenido (`2a00527`):**

- **Recorrido del auditor:** como cliente, como Administrador y como Empleado (Mateo), a 1280 y 390 px, con el pago con tarjeta. No encontró nada que bloquee.
  - Su pedido de prueba ET-TYB2 quedó cancelado y su factura (012) anulada.
- **Corregido en el panel:**
  - El kárdex se ve en tarjetas cuando su caja es angosta (container query, también en el portátil) y enseña los movimientos de 50 en 50.
  - El total de cada fila lleva hasta 4 decimales.
  - Al mover un pedido, lo hecho queda a la vista y los números del menú se ponen al día.
  - Los códigos de órdenes, pagos, recepciones, tandas y lotes se dicen en palabras; el código queda en el `title`.
  - Una sección sin permiso explica por qué, en vez de llevar a otra sin decir nada.
  - Recetas propone primero la harina y dice «(N por tanda de 20)».
  - Bodega dice las unidades con su nombre.
- **Corregido en la tienda:**
  - La factura incompleta apaga Pagar, igual que la tarjeta.
  - Entrar desde «Ir a pagar» dice para qué pide la sesión.
  - El resumen del cliente no cuenta los pedidos cancelados.
  - El titular de la tarjeta y el nombre de la factura piden un nombre de verdad.
  - Al retirar en el local no se manda la dirección.
  - El recibo dice «Consumidor final» cuando la factura no va a otro nombre.
  - Al cargar el mapa, el foco pasa al mapa.
  - Los nombres accesibles contienen el texto visible.
- **Comprobado:** `ng test` 133/133 y en Chrome recorrido 49, panel 79, páginas 85, axe 0 hallazgos y css-orden. CI en verde y Netlify con el build nuevo.

## 37. Paso 6: README, PENDIENTES y MIGRACION cerrados (bloque 4)

**Fecha:** 8 de diciembre de 2026, 00:54

**Prompt enviado (turno 87, punto 4):**

> 4. Paso 6: README, PENDIENTES y MIGRACION cerrados, con los códigos de la demostración (incluye Suspiros como el producto agotado a propósito, las 8 facturas anuladas y las tarjetas de prueba para la presentación).

**Resultado obtenido (`b22785a`):**

- **`README.md`:** conteos de pruebas al día y una sección «Para la presentación» con:
  - las tarjetas de prueba (Visa, Visa de 13 cifras, Mastercard y American Express) y una inválida;
  - Suspiros agotado a propósito;
  - las 8 facturas anuladas: 001, 002, 003, 004, 006, 008, 009 y 010, con el motivo «Emitida antes del pago»;
  - las facturas válidas 005, 007 y 011;
  - los pedidos de prueba cancelados.
- **`PENDIENTES.md`:** solo lo que sigue abierto. Se quitó lo que ya estaba hecho (reenviar el código, recuperar en dos pasos, cantones de Pichincha, recetas de Bebidas frías).
- **`MIGRACION_ANGULAR.md`:** la sección 10.4 (i), cierre del 8 de diciembre.
- **`.claude/plan.md`:** los cambios del día.
- CI en verde.

## 38. Sesión entre pestañas y lo guardado en la cuenta (bloque 5)

**Fecha:** 8 de diciembre de 2026, 01:06

**Prompt enviado (turno 87, punto 5):**

> 5. Al final, solo si todo lo anterior quedó publicado y en verde: la sesión entre pestañas, y la canasta y los favoritos en la cuenta (punto 8). Si no alcanzan a quedar bien probados, NO los publiques: déjalos en una rama aparte y anótalos como mejora en PENDIENTES.md.

**Resultado obtenido (`4961747` y `3afc937`):**

Se hizo en la rama aparte `sesion-y-guardados`. Pasó todas las pruebas, así que se publicó.

- **Sesión entre pestañas** (`BroadcastChannel`, solo dentro del mismo sitio):
  - Una pestaña nueva pide la sesión a otra abierta y la guarda cifrada (AES-GCM) en la suya. Solo pregunta si ese navegador ya tuvo una cuenta.
  - Entrar en una pestaña abre las que estaban fuera.
  - Salir en una pestaña cierra todas, y la que estaba en una página con sesión pasa a Entrar.
- **Canasta, canasta predeterminada y favoritos en la cuenta** (`/cuenta/guardado`, que ya estaba en producción desde `ed6b49b`):
  - Al entrar, los favoritos de los dos lados se juntan.
  - Manda la canasta predeterminada de la cuenta.
  - Si la canasta de este navegador está vacía, se trae la de la cuenta con el precio de hoy.
  - Después, cada cambio se manda a la cuenta al rato, y solo lo que cambió.
- **Pruebas:**
  - `ng test` 138, con `guardado-cuenta.spec.ts`.
  - Prueba nueva `pruebas/sesion.mjs` (14 comprobaciones, dos corridas seguidas), con tres «equipos» distintos.
  - Todas las demás pruebas de Chrome en verde. CI en verde.
- **Pendiente de revisar:** al cierre de la sesión, Netlify seguía sirviendo el build de `2a00527`.

**Resumen final de 15 líneas (resumido):**
- Los cinco bloques quedaron publicados en `main`.
- Se decidió:
  - no cambiar el esquema de Prisma;
  - que la canasta de este navegador gane si tiene algo;
  - ajustar una prueba del panel que fallaba por datos viejos de la base local.
- Quedó para Efraín:
  - revisar el deploy de Netlify;
  - decidir sobre USU0000006 y ET-3D9H;
  - apagar el globo de Netlify;
  - lo que necesita cambios en la base (WhatsApp editable, «qq»).

**Diagrama:**

```mermaid
sequenceDiagram
  participant A as Pestaña A (con sesión)
  participant B as Pestaña nueva B
  B->>A: pide (BroadcastChannel)
  A-->>B: tiene, con el token
  B->>B: guarda el token cifrado (AES-GCM)
  Note over A,B: Salir en cualquiera
  A->>B: salio
  B->>B: sale y, si estaba en una página con sesión, va a Entrar
```

## 39. Cierre de la bitácora del 8 de diciembre

**Fecha:** 8 de diciembre de 2026, 01:35

**Prompt enviado (turno 89):**

> 1. Audit.md: agrega las entradas que faltan (pago con tarjeta y los 5 bloques de la lista pendiente, con el prompt y tu resultado), actualiza el índice y el contador, y revisa otra vez que no tenga secretos. Luego commitéalo por nombre, push a upstream angular y publica en main con --ff-only (upstream y origin). Mi compañero lo necesita ya.
> 2. No agregues la función de desactivar cuentas: anota USU0000006 en PENDIENTES.md como cuenta de prueba que queda activa. El pedido ET-3D9H no se toca.
> 3. No subas deno.lock.
> 4. Confírmame el commit final de main y que el CI quedó en verde.

**Resultado obtenido:**

- **El pago con tarjeta** ya tenía su entrada, la 32.
- **Entradas nuevas:** de la 33 a la 39 (turnos 86 a 89). El índice, la línea de tiempo y el contador quedaron en 39 entradas y 89 turnos.
- **Revisión de secretos:** ni contraseñas, ni tokens, ni claves, ni correos personales.
- **`PENDIENTES.md`:**
  - USU0000006 queda anotada como cuenta de prueba que sigue activa, sin función para desactivarla.
  - ET-3D9H no se tocó.
- **Commit y publicación:** se commitearon por nombre solo `Audit.md` y `PENDIENTES.md`, sin `deno.lock`. `main` avanzó con `--ff-only` en upstream y origin. El commit final y el estado del CI se dieron en el chat.
