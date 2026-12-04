# Cómo trabajamos en el sitio de El Tradicional

Este archivo lo carga Claude Code en cada sesión. Dice el **flujo** de trabajo;
lo que el sitio debe hacer está en `.claude/plan.md`.

## El flujo, siempre en este orden

1. **Conversar el cambio**, corto, solo hasta tener claro qué se quiere. Aquí
   no se toca código. Si hay decisiones abiertas, se preguntan.
2. **Hacerlo y verlo.** Se implementa y se verifica (build y pruebas). Los
   agentes se usan solo si el cambio los justifica: cada uno arranca de cero y
   relee el contexto, que es lo que más tokens gasta.
3. **Aprobación del usuario.**
4. **Cerrar.** Se actualiza `.claude/plan.md` con lo que quedó. Los agentes y
   las skills se tocan solo si cambió una regla o un procedimiento de verdad;
   un cambio de color o de distribución no los toca.

## Reglas fijas

- **Dos ramas, dos momentos** (desde el 17 de noviembre de 2026):
  - **`efra` es para probar.** Ahí se commitea y se pushea sin preguntar,
    a `origin` (`voidholic/Panaderia`, el fork del usuario). Se prueba en
    local (`npm run dev`, `verificar-sitio`, CI local); el fork no corre
    CI en GitHub ni publica.
  - **`main` del repo original es la página desplegada.** `upstream` es
    `arielnoob24/Panaderia`, y su `main` es lo que sirve GitHub Pages. Se
    sube ahí solo cuando el usuario lo pide ("súbelo a la página"), con
    la sección 7 de la skill `publicar`: se traen a `efra` los cambios de
    `upstream/main`, se verifica, `main` avanza en línea recta, se pushea
    a `upstream` y se espera a que Pages lo sirva.
  - La rama `mejoras` ya no se usa.
- Solo servicios gratis, sin tarjeta.
- Los informes de clase admiten como máximo un 5% de texto de IA: lo que
  escribe Claude es material de referencia, nunca texto para entregar.
- El resto de reglas está en la sección 2 de `.claude/plan.md`.
- Copia de la memoria de Claude en `.claude/memoria/`: en una PC nueva, leerla
  al empezar (lecciones como "nunca `git commit -a`" o "el CI rechaza cierta
  palabra").
