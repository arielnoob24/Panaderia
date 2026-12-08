# Migración de la web de Panadería a Angular (Reto 3) – instrucciones específicas

> **Historial cerrado (7 de diciembre de 2026).** La migración está terminada y en producción. Este archivo cuenta qué se hizo y cuándo; lo que sigue vivo está en [`PENDIENTES.md`](PENDIENTES.md). Las secciones 0 a 8 son el encargo original, tal como se escribió.

| Fecha (2026) | Qué quedó hecho |
|---|---|
| 1 de diciembre | Decisiones con el profesor: login propio en la API, `USUARIOS_ROLES` y `CREDENCIALES` (sección 9). |
| 3 de diciembre | Respaldo, `JWT_SECRET_API` y la migración `20261201120000` (usuarios, roles y credenciales) en producción. |
| 4 de diciembre | La API v18 con `/auth/*` (bcrypt y token HS256) y el sitio Angular publicado en Netlify. |
| 5 y 6 de diciembre | Pasos 3 a 10: tienda, canasta, cuenta, pedido, pago simulado, comprobante y el panel completo, con pruebas en Chrome y axe sin hallazgos. |
| 7 de diciembre | Inventario por insumos, compras, pagos y kárdex (`20261124120000` de Ariel y `20261207120000`), API v19 con el ORM del catálogo; sitio más rápido, volver a la página de antes al entrar, panel en bloques con ayuda, textos sin palabras técnicas y datos de demostración. |

## 0. Cómo debes trabajar (léelo primero)

- Esta es mi **primera práctica**: trabaja **paso a paso**. Haz un paso, explica en 2-3 líneas qué hiciste y por qué, y **espera mi confirmación** antes del siguiente.
- Antes de empezar, **lee el repositorio actual** (HTML, CSS, JS) y **la API REST existente** (Reto 2). Resume qué páginas, formularios y endpoints encuentras.
- **No inventes funcionalidades.** Todo lo marcado `[Supuesto]` debes confirmarlo conmigo o con el código real antes de implementarlo.
- Migra, no rediseñes: conserva el diseño y comportamiento actuales.
- Nunca pongas secretos, claves ni URLs privadas en el repositorio. Usa archivos `environment`.
- Al terminar cada paso, ejecuta `ng build` (y las pruebas, si existen) y reporta el resultado.

## 1. Objetivo

Migrar **toda** la página web existente de la panadería (HTML + CSS + JS) a **Angular**, incluyendo **dos sitios**:

1. **E-commerce** (tienda pública).
2. **Sitio administrativo**.

Debe conectarse a la **API REST existente** e integrar **autenticación con JWT** (Reto 3).

## 2. Contexto

- Asignatura: Desarrollo de Plataformas.
- Reto 2 (ya hecho en el backend): CORS, HTTPS, validación, sanitización.
- Reto 3 (ahora): agregar **JWT** y **hash** (hash de contraseñas = backend), con autenticación y autorización; **base de datos confirmada por el profesor**: agregar las tablas `Usuarios` y `Roles` y una **tabla intersección** entre ellas (relación muchos a muchos, p. ej. `usuarios_roles`). **Si la base de datos ya tiene esa estructura, se mantiene tal cual** (no la modifiques ni la dupliques).
- Angular **aún no está configurado** en el proyecto: hay que crearlo desde cero.
- Versión de Angular: la última estable, con componentes standalone `[Supuesto – confirmar con el profesor]`.

## 3. Requerimientos funcionales

| ID | Requerimiento | Estado |
| --- | --- | --- |
| RF-01 | Migrar el sitio e-commerce completo a Angular conservando diseño y comportamiento | Confirmado |
| RF-02 | Migrar el sitio administrativo completo a Angular | Confirmado |
| RF-03 | Crear la aplicación Angular y mover el contenido a componentes | Confirmado |
| RF-04 | Consumir la API REST existente con servicios y `HttpClient` | Confirmado |
| RF-05 | Login y logout con JWT contra el backend | Confirmado |
| RF-06 | Sitio administrativo accesible solo con sesión válida y rol autorizado | Confirmado |
| RF-07 | Inicio, catálogo y detalle de producto | `[Supuesto]`. El sitio React no tiene página de detalle: el detalle es la ficha del catálogo (foto, nombre, precio, tamaños y cantidad), y así se migra (decisión de Efraín, 5 de diciembre de 2026). Una página `/producto/:id` queda como candidata en 10.4 (g). |
| RF-08 | Carrito y confirmación de pedido | `[Supuesto]` |
| RF-09 | Registro de usuario y formularios (contacto) con validación | `[Supuesto]` |
| RF-10 | Panel admin: CRUD de productos y consulta de pedidos | `[Supuesto]` |
| RF-11 | Rutas equivalentes a las páginas actuales; rutas separadas para tienda y admin (`/admin`) | `[Supuesto]`. Tienda (decisión de Efraín, 5 de diciembre de 2026): `/tienda-catalogo` → `/tienda`, `/tienda-panes` → `/tienda/panes`, `/tienda-dulces` → `/tienda/dulces`, `/tienda-bebidas-frias` → `/tienda/bebidas-frias`. Una categoría que no existe muestra la 404. |

Los formularios conservan la validación y sanitización del Reto 2, ahora con **formularios reactivos**.

## 4. Requerimientos técnicos de Angular

**Estructura**

- TypeScript en modo estricto, componentes standalone.
- `core/` (servicios singleton, guards, interceptors), `shared/` (componentes reutilizables), `features/store/` y `features/admin/` con **lazy loading**.
- Componentes pequeños y reutilizables (tarjeta de producto, navbar, footer). La lógica de datos va en servicios, no en las plantillas.
- Router con rutas hijas y ruta comodín 404.

**Sesión y seguridad (JWT)**

- Un único `AuthService` gestiona la sesión. Un `StorageService` envuelve `sessionStorage`/`localStorage` con `try/catch`. Ningún otro código los toca.
- **Token JWT en `sessionStorage` cifrado con AES-GCM** (se borra al cerrar la pestaña). Ver la sección 9.
- `localStorage` solo para datos **no sensibles**: carrito, preferencias de interfaz, último filtro del catálogo.
- Opción "Recordarme" con `localStorage` para el token: **no implementar** hasta que yo lo confirme.
- Interceptor HTTP funcional: añade `Authorization: Bearer <token>` solo a peticiones a la API propia y cierra sesión ante `401`.
- Guards `CanActivateFn`: uno de autenticación y otro de rol para `/admin`. El rol leído del token es solo para la interfaz; el backend valida la autorización real.
- Comprobar la expiración (`exp`) del token al iniciar la app y al navegar.
- El **hash de contraseñas va en el backend** (bcrypt o Argon2), nunca en Angular. El front envía la contraseña por HTTPS.
- Verificar CORS del backend para el origen de Angular (`http://localhost:4200` en desarrollo) y usar HTTPS.
- No usar `innerHTML` sin necesidad ni `bypassSecurityTrust*`.

**Calidad**

- Diseño responsive (móvil, tableta, escritorio) reutilizando el CSS actual, organizado por componente.
- Rendimiento: lazy loading, `OnPush` en listas, `@for` con `track`, imágenes optimizadas.
- Accesibilidad básica: HTML semántico, `alt`, etiquetas en formularios, foco visible, contraste.
- URL de la API en `environment.ts` / `environment.prod.ts`.
- `ng build` sin errores; pruebas mínimas de servicios y guards.

## 5. Reglas de negocio `[Supuesto – verificar en el código actual]`

- El catálogo es público; solo usuarios autenticados confirman pedidos.
- Solo el rol administrador crea, edita o elimina productos y gestiona pedidos.
- Producto: nombre, precio, categoría, imagen, disponibilidad. Cantidad mínima en el carrito: 1.
- Precios y totales se calculan y validan en el backend; el front solo los muestra.

## 6. Plan sugerido (un paso a la vez, esperando mi confirmación)

1. Analizar el repositorio, la API y **el esquema de la base de datos**; entregarme un inventario de páginas, formularios, endpoints y tablas. Verificar si ya existen `Usuarios`, `Roles` y su tabla intersección: si existen, no tocarlas; si no, proponerme el script para crearlas (backend) antes de ejecutarlo.
2. Crear el proyecto Angular y la estructura de carpetas; configurar `environment` y `HttpClient`.
3. Migrar el layout común (navbar, footer) y los estilos globales.
4. Migrar las vistas del e-commerce (inicio, catálogo, detalle) con servicios hacia la API.
5. Migrar carrito y pedido, con carrito en `localStorage`.
6. Implementar `AuthService`, `StorageService`, login/logout, interceptor y guards.
7. Migrar el sitio administrativo bajo `/admin` con lazy loading y guard de rol.
8. Formularios reactivos con validación y sanitización.
9. Responsive, accesibilidad y rendimiento.
10. Pruebas, `ng build`, y README con instrucciones de ejecución.

## 7. Criterios de aceptación

- Todas las páginas y funciones del sitio actual existen en Angular.
- Existen `Usuarios`, `Roles` y su tabla intersección (nuevas o ya presentes, sin duplicados); el rol del usuario llega en el JWT.
- Login con JWT funcional; `/admin` inaccesible sin sesión o sin rol.
- El token solo vive en `sessionStorage`, cifrado con AES-GCM; el hash solo en el backend.
- CORS, HTTPS, validación y sanitización del Reto 2 siguen funcionando.
- `ng build` termina sin errores y el README explica cómo ejecutar el proyecto.

## 8. Preguntas iniciales (respondidas en la sección 9)

- ¿Qué versión de Angular exige el profesor?
- ¿El sitio admin va en la misma app (`/admin`) o en una app aparte?
- ¿Se acepta "Recordarme" con `localStorage`?
- ¿Cuál es la lista de endpoints de la API y su tecnología?
- ¿Fecha y formato de entrega?

## 9. Decisiones tomadas

> Material de referencia, no texto para entregar.

### Confirmadas con el profesor (1 de diciembre de 2026)

**Autenticación propia en la API**

- El hash de contraseñas y el JWT están en el código de **nuestra API** (Edge Function `supabase/functions/api`), no delegados a Supabase Auth: login propio con JWT propio.
- Los hashes bcrypt de `auth.users.encrypted_password` se copian para no pedir contraseñas nuevas (hoy todos son `$2a$10$`, compatibles).
- Transición: mientras el sitio React siga publicado, Supabase Auth sigue funcionando (crear cuenta, verificar, recuperar) y la API acepta los dos tokens, el de Supabase y el propio.

**Roles: `USUARIOS_ROLES` convive con `ROL_Codigo`**

- Es un cambio aditivo. No se eliminan ni se modifican `USUARIOS.ROL_Codigo` ni las funciones que lo leen.
- `USUARIOS_ROLES` lleva PK (`USU_Codigo`, `ROL_Codigo`) y fecha de asignación, al estilo de `ROLES_PERMISOS`, con trigger de auditoría y RLS activo sin políticas.
- La carga inicial copia el rol actual de cada usuario.
- `ROL_Codigo` es el rol principal. `USUARIOS_ROLES` es la fuente de los roles del JWT. Un trigger los mantiene sincronizados.

**Hash en una tabla aparte**

- El hash va en una tabla separada (`CREDENCIALES`), no en una columna de `USUARIOS`, para que:
  - no pase por `vw_usuarios`,
  - no quede en `AUDITORIAS` (`AUD_Antes`/`AUD_Despues`),
  - no salga en ningún JSON,
  - no rompa `FN_USUARIOS_GUARDAR`.
- Sin privilegios para `anon` ni `authenticated`: solo la API (service role) la lee.

**Algoritmos** (no se cambian sin consultar)

- Contraseñas: **bcrypt**, el mismo formato que Supabase. Nunca SHA-256 solo, porque es demasiado rápido.
- Firma del JWT: **HS256** con la librería `jose`. El secreto va en los secrets de Supabase, nunca en el repo.
- Token guardado en el navegador: **AES-GCM**, cifrado reversible, porque Angular necesita recuperar el token. Un hash no sirve ahí.

**Credenciales en el navegador**

- Todo lo que Angular guarde de la API (el JWT y cualquier otra credencial) va en `sessionStorage` **cifrado con AES-GCM**, nunca en texto plano.
- El `StorageService`:
  - cifra con Web Crypto, con un IV aleatorio en cada escritura, y guarda IV + texto cifrado;
  - descifra al leer;
  - es lo único que toca `sessionStorage`.
- La clave AES es una `CryptoKey` **no extraíble**, guardada en IndexedDB para que la sesión sobreviva a una recarga. Si falta la clave o el descifrado falla, no hay sesión y se pide entrar de nuevo.
- Web Crypto es asíncrono:
  - la sesión se carga al arrancar con `provideAppInitializer`;
  - queda en una `signal` para leerla de forma síncrona en el interceptor y los guards.
- Angular nunca guarda claves secretas. En `environment` solo van datos públicos.
- Al cerrar sesión o al expirar el token se borran el valor cifrado y la clave de IndexedDB.
- **Límite honesto:** el cifrado en el navegador dificulta la lectura casual, pero no sustituye las defensas contra XSS. Cualquier script que corra en la página puede usar la clave para descifrar, aunque no pueda exportarla. Por eso se mantienen:
  - la expiración corta del JWT (1 hora);
  - nada de `innerHTML` ni `bypassSecurityTrust*`;
  - una Content-Security-Policy compatible con GitHub Pages.

### Propuestas (aprobadas y aplicadas así)

- **`CREDENCIALES` como historial 1:N**, no 1:1. La regla del modelo "Sin 1:1" (plan, sección de la base) impide una tabla con PK = `USU_Codigo`. Por eso lleva:
  - código propio (`CRE0000001`);
  - `CRE_Vigente`, con un índice único parcial: una sola contraseña vigente por usuario.
- **Costo de bcrypt: 10**, igual al de los hashes que ya existen.
  - Medido en local con `bcryptjs`: 78–110 ms (costo 10), 156–172 ms (11) y 312–344 ms (12) de CPU por verificación.
  - El límite de las Edge Functions es de 2 s de CPU por petición, y no hay Web Workers, así que se usa bcrypt en JavaScript puro.
- **Registro en dos pasos** (`/auth/registro` + `/auth/verificar`), para conservar la verificación del correo de hoy.
- **Pruebas de la migración en Supabase local** (Docker, gratis) y en PGlite, no en una rama de Supabase: las ramas se cobran por hora.

**Aprobadas el 1 de diciembre de 2026:** las cuatro propuestas anteriores (CREDENCIALES 1:N, costo 10, registro en dos pasos y pruebas en Supabase local). Además:

- `quienLlama` decide por el claim `iss`, no por el algoritmo.
  - Si es `el-tradicional-api`: `jose` + `JWT_SECRET_API` + `algorithms: ["HS256"]`.
  - Si es el de Supabase: `auth.getUser`, como hoy.
  - Un token propio inválido da 401 y nunca cae al camino de Supabase.
- `index.ts` se trabaja sobre la versión desplegada (v16 = `b7f859f`), no sobre la copia de `main` con el ORM sin commitear.

**Aprobada con un ajuste:** `FN_SESION_VALIDA(p_auth, p_emitido)`, incluida en la migración.

- La API la llama en cada petición con token propio (`p_auth` = `sub`, `p_emitido` = `iat`).
- Da falso si la cuenta está desactivada o si la contraseña vigente cambió **más de 5 segundos** después de emitir el token.
- La tolerancia de 5 s existe porque el `iat` va en segundos enteros y la API firma el token justo después de guardar la contraseña: sin ella, el token recién emitido podría quedar inválido.
- Así un usuario desactivado pierde el acceso al instante, y cambiar o recuperar la contraseña cierra las otras sesiones.

## 10. Estado y traspaso

> Para quien continúe. Todo lo necesario está aquí; no hace falta preguntar nada de lo que este documento ya decide.
> Al día el 8 de diciembre de 2026: de (a) a (i) hechos y publicados (`2a00527`). Lo que queda está en `PENDIENTES.md`.

### 10.1 Qué está hecho

Todo en la rama **`angular`** de `arielnoob24/Panaderia`, que sale de `b7f859f` (el mismo commit que `main` en GitHub y que la Edge Function desplegada, v16).

- Para Ariel ese repo es `origin`.
- En la máquina de Efraín es **`upstream`**: su `origin` es el fork `voidholic/Panaderia`, que no tiene `angular`. Allí se pushea con `git push upstream angular`.

| Fase | Qué | Commit | Verificación |
| --- | --- | --- | --- |
| 1 | Migración `supabase/migrations/20261201120000_usuarios_roles_y_credenciales.sql`: `USUARIOS_ROLES`, `CREDENCIALES`, `FN_CREDENCIALES_GUARDAR`, `FN_CREDENCIAL_DE`, `FN_SESION_VALIDA` (con tolerancia de 5 s) y los triggers de transición. Su reversa en `supabase/reversas/` (fuera de `migrations/` a propósito, para que nunca se aplique sola). | `a4c9d24` y el commit de traspaso que trae este documento | **18 de 18** pruebas en Supabase local (Docker): las 17 originales y la de la tolerancia. La reversa deja el esquema `public` idéntico byte a byte (`pg_dump --schema-only`) y Supabase Auth sigue funcionando. |
| 2 (paso 2 del plan) | Proyecto Angular 22.3.0 en `angular/`: standalone, sin zone.js, `OnPush`, TypeScript estricto, tienda y `/admin` con lazy loading, 404, `environment.ts`/`environment.prod.ts` y `HttpClient` con fetch. `StorageService`: `sessionStorage` cifrado con AES-GCM y clave no extraíble en IndexedDB. | `a4c9d24` | `ng test`: **19 de 19**. `ng build`: sin errores ni avisos. Repetido el 3 de diciembre con Node 26.3.0 (Angular 22 lo admite; el CI usa 24.15.0). |
| 3 (esperaba a d; hecho) | `/auth/*` y `quienLlama` por `iss` en `supabase/functions/api/index.ts`, sobre la v16. Dependencias exactas en `deno.json`: `jose` 6.2.18 y `bcryptjs` 3.0.2. Detalle en 10.4 (d). | `ee18303` (runtime local), `2291eec` (`quienLlama`), `509fcef` (login), `3f7314d` (registro), `7b255fb` (clave y recuperar) y el commit de este traspaso (pruebas en el repo) | En Supabase local: **60 de 60** (`npm run probar-fase3`) y la Fase 1 sigue en **18 de 18**. Cubren las 10 pruebas de 10.4 (tabla en 10.4). Peor caso de CPU de bcrypt en una petición: 133 ms. |

Las pruebas están en `supabase/pruebas-locales/` para poder repetirlas: `fase1.mjs` y `fase3.mjs` (con sus secciones en `fase3/`).

Después, el 4 de diciembre: `e2d0849` (CORS para el sitio Angular en Netlify, prueba E6: **61 de 61**) y `605f477` (`angular/netlify.toml` y la espera de la prueba de humo, ver 10.6).

### 10.2 Qué hay en producción (4 de diciembre de 2026)

Lo decidió y aprobó Efraín, responsable del proyecto, con acceso al equipo de Supabase de Ariel. El detalle de cada paso y sus resultados está en 10.4.

| Qué | Dónde | Estado |
| --- | --- | --- |
| Base | Supabase `ugscqizansixnsuzljtu` | 21 migraciones; la última, `20261201120000_usuarios_roles_y_credenciales` |
| Secret | `JWT_SECRET_API` | Puesto (48 bytes al azar, nunca mostrado) |
| Edge Function `api` | https://ugscqizansixnsuzljtu.supabase.co/functions/v1/api | **v19** (7 de diciembre de 2026), `verify_jwt: false`, con `/auth/*`, el ORM del catálogo y las rutas del inventario (10.4 h) |
| Sitio React (Pages) | https://arielnoob24.github.io/Panaderia/ | `main` = `605f477` |
| Sitio React (Netlify) | https://el-tradicional-panaderia.netlify.app | rama `main` del fork |
| API Express (Render) | https://el-tradicional-api.onrender.com | rama `main` del fork |
| **Sitio Angular (Netlify)** | https://el-tradicional-angular.netlify.app | rama `main` del fork, base `angular/` |

### 10.3 Cómo continuar

**Requisitos:** Git, Node 24 (el CI usa 24.15.0; también funciona con Node 26) y, para la base local, Docker Desktop.

```sh
git fetch origin              # en la máquina de Efraín: git fetch upstream
git switch angular            # o: git worktree add ../Panaderia-angular angular
```

**Angular** (carpeta `angular/`):

```sh
cd angular
npm ci
npx ng serve                  # http://localhost:4200
npx ng test --watch=false     # 19 pruebas
npx ng build                  # deja dist/el-tradicional/ (ignorado por git)
```

En desarrollo, `environment.ts` apunta a la API desplegada. Para probar `/auth/*` en local se cambia a `http://127.0.0.1:54321/functions/v1/api` (está comentado en el archivo).

**Supabase local** (carpeta `supabase/pruebas-locales/`; no usa ningún secreto real, las claves locales las genera el CLI):

```sh
cd supabase/pruebas-locales
npm ci

# La primera vez: el secreto de prueba, solo local (cualquier .env está ignorado por git).
node -e "require('fs').writeFileSync('.env','JWT_SECRET_API='+require('crypto').randomBytes(48).toString('base64')+'\n')"

npm run levantar-funciones    # supabase start con edge-runtime y mailpit (la Fase 3 los necesita)
npm run probar                # Fase 1: 18 pruebas; deja la base con bd/ y la migración
npm run funciones             # en OTRA terminal: sirve supabase/functions/api con el .env
npm run probar-fase3          # Fase 3: 61 pruebas
npm run apagar                # supabase stop
```

- `npm run levantar` (sin edge-runtime ni mailpit) sigue sirviendo para repetir solo la Fase 1.
- Los dos scripts **se niegan a correr** si la API (o mailpit) no es de `127.0.0.1`, o si faltan los contenedores de esta carpeta.
  - `fase1.mjs` borra y recrea el esquema `public` y las cuentas de la base **local**.
  - `fase3.mjs` además exige que Auth pida confirmar el correo, que exista el `.env` y que la función responda. Crea cuentas nuevas en cada corrida y no borra nada.
- **La función se sirve desde el repo, sin copia ni enlace.** En `supabase/pruebas-locales/supabase/config.toml`, `[functions.api]` apunta a `../../functions/api/index.ts` y a su `deno.json`, y el CLI monta esa ruta. Se eligió así porque en Windows los enlaces simbólicos piden permisos.
- **Ese config es solo de pruebas.** El de la raíz (`supabase/config.toml`) es el del proyecto real y no se toca para probar. Lo que cambia el de pruebas:
  - `enable_confirmations = true`, como en producción, para que crear la cuenta mande el código;
  - plantillas `confirmation` y `recovery` con `{{ .Token }}` (`supabase/templates/codigo.html`). La plantilla por defecto del CLI solo trae un enlace, y las pruebas leen el código de 6 cifras de mailpit (`http://127.0.0.1:54324`).
  - Cambiar este config pide reiniciar: `npm run apagar` y `npm run levantar-funciones`.

**Trampas conocidas del entorno local:**

- **`exit 137` al relanzar `npm run funciones`.** Si se detiene y se vuelve a lanzar enseguida, el contenedor `supabase_edge_runtime_et_pruebas_locales` puede caerse con `EdgeRuntimeContainerCrashedError ... exit 137`, porque el anterior todavía se está borrando. Se esperan unos segundos y se lanza otra vez.
- **Windows.** Detener la tarea de `npm run funciones` (desde otra herramienta o con Ctrl+C a medias) puede no cortar el proceso del CLI. El contenedor sigue arriba y sirve con recarga en caliente, también los cambios de `deno.json`. Se ve con `docker ps`.
- **Registros.**
  - El de la función (`console.log`, por ejemplo `auth bcrypt N ms`) se lee con `docker logs supabase_edge_runtime_et_pruebas_locales`.
  - GoTrue escribe en **stderr**: hay que leerlo con `2>&1`.
- **CORS y Kong.** En local, Kong (el gateway del CLI) tiene el plugin `cors` en `/functions/v1/`: responde el `OPTIONS` él mismo y cambia `Access-Control-Allow-Origin` por `*`. Por eso la sección E de `fase3.mjs` le habla directo a edge-runtime (`:8081`, dentro de la red de Docker) con el `curl` del contenedor de la base. En producción hay que comprobar el CORS de verdad en (e).

### 10.4 Pasos hasta producción (todos hechos)

| # | Qué | Quién | Por qué espera |
| --- | --- | --- | --- |
| a | ✅ **Respaldo de la base** con `supabase db dump`. Los archivos van **fuera del repo**. | Efraín | **Hecho el 3 de diciembre de 2026** (23:03–23:04, hora de Ecuador). Ver "(a) a (e): lo que se hizo", abajo. |
| b | ✅ **Poner `JWT_SECRET_API`** en los secrets de Supabase, sin pasarlo por chats ni por el repo. | Efraín | **Hecho el 3 de diciembre de 2026.** |
| c | ✅ **Aplicar la migración en producción** y verificarla con consultas de solo lectura. | Efraín | **Hecho el 3 de diciembre de 2026**, después de (a). Las verificaciones cuadran. |
| d | ✅ **Fase 3:** `/auth/*` en `supabase/functions/api/index.ts`, probado en local. | Efraín | **Hecho el 3 de diciembre de 2026** (ver 10.1 y "(d) Lo que quedó"). Quedan dos casos borde, anotados abajo y sin implementar. |
| e | ✅ **Desplegar la función** `api`. | Efraín | **Hecho el 4 de diciembre de 2026** (v18), después de (a), (b), (c) y de la regresión del sitio React. Las dos verificaciones obligatorias pasan. |
| f | ✅ **Pasos 3 a 10 del plan** (sección 6). El paso 2 ya estaba hecho. | Efraín | **Hecho el 5 de diciembre de 2026**, hasta `e2b3122`; aprobado por Efraín el 6 de diciembre. Detalle de cada paso en "(f) Paso 3" a "(f) Paso 10", abajo. |
| g | **Revisión del flujo como producto vendible**, después de terminar los pasos 3 a 10. El profesor pidió que el flujo de la tienda y del panel sea coherente, funcional y viable como producto real. | Efraín | Mientras se migra no se cambia nada del flujo: lo que no tenga sentido se apunta abajo, en "(g) Para revisar", con una línea. |

**(a) a (e): lo que se hizo** (3 y 4 de diciembre de 2026, desde la red de Efraín, que llega a 5432/6543, con el CLI 2.122.0 de `supabase/pruebas-locales/node_modules`, desde la raíz del worktree de `angular`):

| Paso | Comando | Resultado |
| --- | --- | --- |
| Acceso | `supabase login` y `supabase link --project-ref ugscqizansixnsuzljtu` (los escribió Efraín en su terminal) | `ElTradicional`, `ACTIVE_HEALTHY`, Postgres 17.11; `secrets list` y `functions list` responden. Los `db dump`, `db push` y `db query` no pidieron la contraseña: el CLI usa un rol de acceso temporal |
| (a) | Los 4 `db dump` de abajo, a `C:\Users\Efrain\respaldos-el-tradicional\2026-12-03\` (fuera del repo) | `roles.sql` 479 B (el rol `api_render` y los `statement_timeout`), `esquema.sql` 268 895 B, `datos.sql` 440 086 B (86 `COPY`, con `usuarios`, `productos` y `pedidos`), `auth-datos.sql` 46 057 B (con `auth.users`) |
| (b) | `secrets set JWT_SECRET_API=...` con 48 bytes de `crypto.randomBytes` en base64, generados con node en la misma línea y sin imprimirse | `secrets list` muestra `JWT_SECRET_API` (2026-12-04T04:05:27Z) |
| (c) | `db push --linked --dry-run` | Lista **solo** `20261201120000_usuarios_roles_y_credenciales.sql`; las otras 20 coinciden |
| (c) | `db push --linked` | Aplicada, salida 0 |
| (c) | Las consultas de verificación de abajo, en una sola consulta con `SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY` (`db query --linked -f`; esta versión del CLI no tiene `--read-only`) | Última migración `20261201120000`; usuarios **4** = roles asignados **4**; `sin_rol_principal` **0**; vigentes **4** = usuarios con hash bcrypt en `auth.users` **4**; trigger `tg_auth_users_credencial`; privilegios de `anon`/`authenticated` **0**; hashes en `AUDITORIAS` **0** |
| (e) | Regresión del sitio React: `npm ci`, `npm run build` y `npm run probar` en `frontend/` | **43 de 43** |
| (e) | `functions deploy api --no-verify-jwt --project-ref ugscqizansixnsuzljtu`, desde la raíz (usa `supabase/config.toml`) | **v18**, `verify_jwt: false`. Antes estaba en la v16; no se sabe de dónde salió la v17 (no fue de esta sesión) |

**(e) Verificaciones en producción**, con una cuenta de prueba nueva de Efraín (`+prueba2` en su correo, `USU0000006`; su clave se generó al azar y no está en ningún archivo del repo):

| Verificación | Esperado | Resultado |
| --- | --- | --- |
| `/productos` | 200, igual que la v16 | 200, idéntico byte a byte a la respuesta de la v16 (6833 B) |
| Tienda en Pages y en Netlify (Chrome) | Carga los productos | 30 precios en cada una, 0 errores. Pages usa la Edge Function, Netlify usa Render |
| `POST /auth/registro` | 202 | 202 (el código llegó al correo) |
| `POST /auth/verificar` | 201 con token propio | 201; `iss el-tradicional-api`, `aud el-tradicional`, `roles ["Cliente"]`, 3600 s |
| `POST /auth/login` con el correo en mayúsculas | 200 | 200 |
| Clave mala y correo inexistente | El mismo 401 | 401 y 401, el mismo cuerpo |
| `GET /cuenta` con el token propio; con la firma alterada | 200 / 401 | 200 con el correo / 401 |
| Fila en la base (solo lectura) | Rol Cliente, credencial vigente | `ROL003`, activa; `API` vigente, dos `AUT` en el historial |
| **Cierre de sesiones de Supabase** al cambiar la clave con `PUT /auth/clave` | Access viejo 403, refresh 400 | **403 `session_not_found`** y **400 `refresh_token_not_found`**. Producción las cierra: **no hizo falta** el respaldo con `signOut` global |
| Token propio viejo / nuevo después del cambio; Supabase con la clave nueva / la vieja | 401 / 200; 200 / 400 | 401 / 200; 200 / 400 |
| **CORS real**: `OPTIONS /auth/login` y respuestas (login 400, recuperar 202, clave 401, productos 200) desde `https://arielnoob24.github.io`, `https://el-tradicional-angular.netlify.app` y `http://localhost:4200` | Cada una con su origen, `Vary: Origin` | Las 3, con su origen. `https://otro.example` recibe el de Pages, nunca `*` |

**Después de (e)**, el mismo día:

- `main` avanzó con `--ff-only` hasta `angular` (`b7f859f..605f477`) en `upstream` y en `origin`, y `efra` del fork quedó igual. CI de `main` en verde, con el `deploy` de Pages.
- Netlify (`el-tradicional-panaderia`) y Render (`el-tradicional-api`) publican `main` (ver `PENDIENTES.md` 2.4).
- **Sitio Angular:** `el-tradicional-angular` en el Netlify de Efraín (gratis), conectado a `voidholic/Panaderia` rama `main`, base `angular/`, con `angular/netlify.toml` (`npm run build`, publica `dist/el-tradicional/browser`, `/* → /index.html 200`). Comprobado en Chrome: `/` pinta "El Tradicional"; `/admin` pinta "Panel"; una ruta que no existe pinta la 404 de Angular ("No encontramos esta página"); 0 errores de consola. Ojo: por la redirección, un archivo que no existe (`/no-existe.js`) también devuelve `index.html` con 200.

**(a) Respaldo** (desde la raíz del repo; `RESP` es una carpeta fuera del repo):

```sh
npx supabase login
npx supabase link --project-ref ugscqizansixnsuzljtu
RESP=~/respaldos-el-tradicional/$(date +%Y-%m-%d) && mkdir -p "$RESP"
npx supabase db dump --linked --role-only -f "$RESP/roles.sql"
npx supabase db dump --linked -f "$RESP/esquema.sql"
npx supabase db dump --linked --data-only --use-copy -f "$RESP/datos.sql"
npx supabase db dump --linked --data-only --use-copy --schema auth -f "$RESP/auth-datos.sql"
```

`link` pide la contraseña de la base. Se escribe en la terminal, no en un archivo ni en un chat.

**(b) Secret** (genera el valor y lo sube sin mostrarlo):

```sh
npx supabase secrets set JWT_SECRET_API="$(openssl rand -base64 48)" --project-ref ugscqizansixnsuzljtu
npx supabase secrets list --project-ref ugscqizansixnsuzljtu   # solo muestra el nombre y un resumen
```

**(c) Migración en producción** (desde la rama `angular`, después de a):

```sh
npx supabase db push --linked --dry-run   # debe listar SOLO 20261201120000_usuarios_roles_y_credenciales
npx supabase db push --linked
```

- Si el `--dry-run` lista otra migración, se para y se pregunta.
- La migración corre en una transacción y termina con una comprobación (`DO`): si algo no cuadra, se deshace entera.
- **Choque con `main`:** la copia de trabajo de `main` de Ariel tiene `20261124120000_produccion_dice_todo_lo_que_falta.sql`, sin commitear y sin aplicar. Revisado: tiene otra versión, no toca ningún objeto de esta (solo `FN_CANTIDAD_TEXTO` y `FN_ORDENES_PRODUCCION_APROBAR`) y no se cruzan. Pero su fecha es **anterior**. Si esta se aplica primero, `db push` dirá que aquella está fuera de orden y habrá que aplicarla con `npx supabase db push --include-all`. No es un error de datos.

Verificación, solo lectura (SQL editor del panel o `npx supabase db query --linked --read-only "..."`):

```sql
SELECT version, name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 2;
SELECT (SELECT count(*) FROM usuarios) AS usuarios,
       (SELECT count(*) FROM usuarios_roles) AS roles_asignados,      -- = usuarios
       (SELECT count(*) FROM usuarios u WHERE NOT EXISTS (
          SELECT 1 FROM usuarios_roles ur WHERE ur.usu_codigo = u.usu_codigo AND ur.rol_codigo = u.rol_codigo)) AS sin_rol_principal,  -- = 0
       (SELECT count(*) FROM credenciales WHERE cre_vigente) AS vigentes;  -- = usuarios con hash bcrypt en auth.users
SELECT tgname FROM pg_trigger WHERE tgrelid = 'auth.users'::regclass AND NOT tgisinternal;  -- tg_auth_users_credencial
SELECT grantee, privilege_type FROM information_schema.role_table_grants
 WHERE table_name IN ('credenciales', 'usuarios_roles') AND grantee IN ('anon', 'authenticated');  -- 0 filas
SELECT count(*) FROM auditorias WHERE aud_antes::text ~ '\$2[aby]\$' OR aud_despues::text ~ '\$2[aby]\$';  -- 0
```

Si hay que deshacerla: `supabase/reversas/20261201120000_usuarios_roles_y_credenciales.sql` y después `npx supabase migration repair --status reverted 20261201120000 --linked`.

**(d) Fase 3: diseño acordado** (sobre `index.ts` v16 de esta rama; lo que se ajustó al hacerlo está en "(d) Lo que quedó", más abajo):

- **`quienLlama`:** lee `iss` sin verificar (`decodeJwt` de `jose`), solo para elegir el camino.
  - `iss = el-tradicional-api` → `jwtVerify` con `JWT_SECRET_API`, `algorithms: ["HS256"]`, `issuer: "el-tradicional-api"` y `audience: "el-tradicional"`. Si falla → **401, sin caer nunca al camino de Supabase**. Si pasa → `rpc('fn_sesion_valida', { p_auth: sub, p_emitido: iat })`; si da falso → 401.
  - Otro `iss` (Supabase) → `auth.getUser(token)`, como hoy.
- **Token propio:** `{ iss: "el-tradicional-api", aud: "el-tradicional", sub: <USU_CodigoAuth>, usu: <USU_Codigo>, roles: [...], iat, exp: iat + 3600 }`. `sub` es el uuid de Auth, para que las funciones `fn_admin_*` sigan igual.
- **bcrypt:** `npm:bcryptjs`, costo 10. La contraseña va de 8 a 72 bytes.
- **Endpoints:**
  - `POST /auth/login { correo, clave }`:
    1. `FN_CREDENCIAL_DE` y `bcrypt.compare`.
    2. Si falla, anota en `ACCESOS` (`CLA`, `NVE`, `INA`, `BLO`, como hoy) con el mismo mensaje para "no existe" y "clave mala".
    3. Si pasa, devuelve el token con los roles de `USUARIOS_ROLES`.
  - `POST /auth/registro { correo, clave, nombres, apellidos, celular }` → `auth.signUp`, que manda el código de 6 cifras de siempre.
  - `POST /auth/verificar { correo, codigo }`:
    1. `verifyOtp` (tipo `signup`).
    2. `FN_USUARIOS_GUARDAR`. El trigger pone el rol Cliente y copia el hash `AUT`.
    3. Devuelve el token.
  - `PUT /auth/clave { claveActual, claveNueva }`, con token propio:
    1. `FN_SESION_VALIDA`.
    2. Compara `claveActual`. Si no coincide, responde 400 y anota `CLA`.
    3. La nueva tiene que ser distinta de la actual.
    4. `auth.admin.updateUserById(sub, { password })`. El trigger copia el hash `AUT`.
    5. `FN_CREDENCIALES_GUARDAR(usu, bcrypt(claveNueva), 'API')`.
    6. Devuelve un token nuevo. Los viejos quedan inválidos.
  - `POST /auth/recuperar { correo }` → `resetPasswordForEmail`. Responde **siempre 202** con el mismo texto, exista o no el correo.
  - `POST /auth/recuperar/verificar { correo, codigo, claveNueva }` → `verifyOtp` (tipo `recovery`), luego los pasos 4 a 6 de `PUT /auth/clave`.
  - **Orden:** primero Supabase y después nuestro hash. Si falla nuestra escritura, la vigente queda `AUT` con la misma contraseña y nadie se queda fuera.
- **`supabase/config.toml`:** `[functions.api]` con `verify_jwt = false`, como está desplegada, para que la gateway no rechace el token propio. Ya estaba en el repo; no hubo que agregarlo.
- **CORS:** ya admite `http://localhost:4200` (regla `LOCAL`) y `https://arielnoob24.github.io` (`PUBLICADA`). El 4 de diciembre se agregó `https://el-tradicional-angular.netlify.app` (y sus vistas previas) a la regla `NETLIFY` (`e2d0849`, prueba E6).

**Pruebas que tiene que pasar la Fase 3** (en Supabase local, extendiendo `supabase/pruebas-locales/`):

1. Token propio válido → 200 en `/cuenta` y en `/admin/*` según rol.
2. Token propio con la firma alterada, con `alg: none` o RS256 y `iss` propio, con otro `aud`, o vencido → **401**, y no se consulta a Supabase Auth.
3. El token de Supabase (sitio React) sigue funcionando en todas las rutas de hoy.
4. Login correcto con un hash copiado (`AUT`) y con uno propio (`API`). Clave mala y correo inexistente dan la misma respuesta, y se anota `ACCESOS`. Cuenta inactiva → `INA`. Bloqueo por intentos → `BLO`.
5. Cuenta desactivada después del login → la siguiente petición da 401.
6. `PUT /auth/clave` → el token viejo da 401 y el nuevo 200. El login de Supabase con la clave nueva funciona y con la vieja no.
7. `/auth/registro` + `/auth/verificar` → fila en `USUARIOS`, rol Cliente, credencial vigente, token. Un correo repetido o un código malo dan error.
8. `/auth/recuperar` → 202 igual para un correo que existe y uno que no. `/auth/recuperar/verificar` con un código malo → 400; con el bueno → cambia la clave y cierra las otras sesiones.
9. Ninguna respuesta ni fila de `AUDITORIAS` lleva un hash.
10. CORS desde `http://localhost:4200` y desde Pages. Cada petición con bcrypt queda por debajo de 2 s de CPU.

**(d) Lo que quedó** (ajustes al diseño, acordados al hacerlo):

- **Token propio:** `quienLlamaPropio` lo verifica y llama a `FN_SESION_VALIDA`. Después carga la cuenta con `auth.admin.getUserById(sub)`, para que `/cuenta`, `/pedidos` y `/admin/*` sigan igual (usan `id`, `email` y `user_metadata`). Un token propio que no vale nunca consulta a Supabase Auth (pruebas A3 a A10).
- **Largo de la clave, en bytes** (bcrypt solo mira los 72 primeros):
  - al entrar, de **6** a 72, porque Supabase admite claves de 6 y puede haber cuentas viejas de 6 o 7 caracteres;
  - al crearla o cambiarla, de **8** a 72, con las reglas del formulario del sitio: una minúscula, una mayúscula y un número (`fallaClaveNueva`).
- **`POST /auth/login`:**
  - Clave mala, correo inexistente y largo imposible dan el mismo 401 con el texto del sitio React. En los tres se corre bcrypt una vez (con un hash de relleno si no hay cuenta), para que el tiempo tampoco los distinga.
  - En `ACCESOS` solo se anotan cuentas que existen: CLA si la clave es mala.
  - Si la clave es buena: INA → 403; NVE (correo sin confirmar en Auth) → 403; BLO → 429 (lo decide `TG_ACCESOS_BLOQUEO`).
  - El correo se pasa a minúsculas, igual que en `FN_CREDENCIAL_DE`.
- **`POST /auth/registro`:**
  - Recibe `{ correo, clave, nombres, apellidos, celular }`, con el celular en formato `09XXXXXXXX`.
  - Guarda en `user_metadata` las claves que usa el sitio React (`nombre`, `telefono`, `direccion`) más `nombres` y `apellidos`, para que la cuenta sirva en los dos sitios.
  - Con un correo ya registrado responde 409 con los mismos dos textos del sitio React (`SesionProvider.jsx`, `crear`). Si la cuenta existe pero sin verificar, Supabase reenvía el código y la respuesta es 202, como hoy.
- **`signUp` y `verifyOtp` usan un cliente nuevo en cada petición** (`authPublica`, con la clave anónima y sin guardar la sesión). Si usaran `base`, la sesión de esa persona quedaría en el cliente compartido y las consultas siguientes saldrían con su token en vez de la clave de servicio.
- **`PUT /auth/clave`:**
  - Solo acepta token propio; con el de Supabase responde 401.
  - Si la clave actual no es correcta → 400 y CLA.
  - Si la nueva es igual a la actual → 400 con el texto del sitio.
  - Si falla `FN_CREDENCIALES_GUARDAR`, responde igual 200 y lo anota en el registro. La vigente ya es la `AUT` con la clave nueva (prueba D8).
- **`POST /auth/recuperar`:**
  - Responde siempre 202 con el mismo texto. Solo un correo con formato inválido da 400.
  - El envío sigue después de responder (`EdgeRuntime.waitUntil`), así que tampoco el tiempo dice si la cuenta existe.
  - En `/recuperar/verificar`, «distinta de la actual» se comprueba **después** del código bueno: antes le diría a cualquiera si una clave es la de una cuenta. Una cuenta desactivada responde 403 y no cambia nada.
- **Sesiones de Supabase al cambiar la clave:** en el GoTrue local, `updateUserById` con `password` ya cierra todas las sesiones de Supabase de la cuenta (pruebas D4 y D12). No se agregó código para eso. Comprobado en producción el 4 de diciembre (e): también las cierra (403 y 400).
- **CPU de bcrypt:** se mide en la función y se escribe en el registro (`auth bcrypt N ms` y `auth bcrypt-hash N ms`), no en una cabecera. Peor caso en local: 76 ms comparar + 57 ms hashear.

**Cómo quedan cubiertas las 10 pruebas** (`npm run probar-fase3`, 60 de 60 al cerrar (d); 61 de 61 desde `e2d0849`, con E6):

| # | Prueba de la lista | Pruebas de `fase3.mjs` |
| --- | --- | --- |
| 1 | Token propio válido → 200 en `/cuenta` y `/admin/*` según rol | A1, A2, B1, C6 |
| 2 | Firma alterada, `alg: none`, RS256, otro `aud` o vencido → 401, sin consultar a Supabase Auth | A3 a A9 (también otro secreto y sin `sub`), contando en el registro de GoTrue las llamadas a `/user` y `/admin/users` |
| 3 | El token de Supabase sigue en todas las rutas de hoy | A12 (`/cuenta`, `/productos`, `/pedidos`, `/admin/yo`, `/admin/pedidos`, `/admin/productos`), A13 |
| 4 | Login con hash `AUT` y `API`; clave mala = correo inexistente; `ACCESOS`; INA; BLO | B1 a B13 (también NVE, correo en mayúsculas, claves de 6 y de más de 72 bytes, y bcrypt una vez por login) |
| 5 | Cuenta desactivada después del login → 401 | A10 |
| 6 | `PUT /auth/clave` → token viejo 401, nuevo 200; Supabase con la clave nueva sí y con la vieja no | D1 a D9 (el cambio va 6 s después del login, por la tolerancia de 5 s; D8 es la escritura propia que falla) |
| 7 | Registro + verificar → fila, rol Cliente, credencial vigente, token; correo repetido o código malo dan error | C1 a C13 |
| 8 | Recuperar: 202 igual exista o no; código malo → 400; el bueno cambia la clave y cierra las otras sesiones | D10 a D14 |
| 9 | Ninguna respuesta ni fila de `AUDITORIAS` lleva un hash | F2 (las 73 respuestas de la corrida) |
| 10 | CORS desde `localhost:4200` y Pages; bcrypt por debajo de 2 s de CPU | E1 a E6 (preflight y respuestas de las 6 rutas `/auth/*`, directo a edge-runtime; E6 es el sitio Angular en Netlify); F1 |

**Casos borde** (anotados, sin implementar; pasaron a `PENDIENTES.md`):

1. **`/auth/verificar`:** si `verifyOtp` pasa pero `FN_USUARIOS_GUARDAR` (o `FN_CREDENCIAL_DE`) falla, la cuenta queda verificada en Auth sin fila en `USUARIOS` ni credencial. Así responde cada ruta:
   - `/auth/verificar` → 500;
   - un reintento con el mismo código → `CODIGO_MAL` (ya se usó);
   - `/auth/login` → el 401 genérico;
   - `/auth/registro` → 409.
2. **`/auth/recuperar/verificar`:** si la cuenta existe en Auth pero no en `USUARIOS`, el código queda usado y responde 500 sin cambiar la clave. La persona pide otro código y le vuelve a pasar lo mismo.

**Propuesta:** completar la cuenta en `/auth/login`, como hace hoy el sitio React con `traerCuenta` (`POST /cuenta` al entrar si falta la fila).
- Si `FN_CREDENCIAL_DE` no encuentra el correo, se busca la cuenta en Auth.
- Si está verificada y la clave coincide con `auth.users.encrypted_password` (con una función `SECURITY DEFINER` solo para `service_role`), se llama a `FN_USUARIOS_GUARDAR` con `user_metadata` (el trigger copia el hash `AUT`) y se sigue como un login normal.
- Si la clave no coincide, la respuesta es el mismo 401 de siempre.
- En recuperar se usa lo mismo antes de cambiar la clave.

La alternativa mínima es que el 500 de `/auth/verificar` diga «Tu correo quedó verificado: entra con tu correo y contraseña».

**(e) Despliegue** (hecho el 4 de diciembre de 2026; resultados arriba, en "(a) a (e): lo que se hizo"), solo después de (a), (b) y (c), y de la regresión del sitio React (`npm run probar` en `frontend/`: entrar, comprar, la cuenta y el panel con una cuenta de prueba):

```sh
npx supabase functions deploy api --no-verify-jwt --project-ref ugscqizansixnsuzljtu
```

**Verificaciones obligatorias después de desplegar**, con una cuenta de prueba:

1. **Cierre de las sesiones de Supabase al cambiar la clave.** En local, `updateUserById` las cierra; en producción hay que comprobarlo:
   1. entrar con la cuenta de prueba (sitio React o `/auth/v1/token`) y guardar el access token y el refresh token;
   2. cambiar la clave con `PUT /auth/clave`;
   3. `GET /auth/v1/user` con el access viejo tiene que dar **403**, y el refresh, **400**.

   Si producción **no** las cierra, se implementa el respaldo: después de `updateUserById`, entrar con la clave nueva en un cliente temporal (`authPublica`) y hacer `signOut({ scope: "global" })`. En local ese respaldo cierra todo: logout 204, access 403 `session_not_found` y refresh 400 `refresh_token_not_found`.
2. **CORS de verdad.** En producción la gateway no tiene el plugin `cors` del Kong local. Hay que comprobar desde `http://localhost:4200` y desde Pages que el `OPTIONS` y las respuestas de `/auth/*` traen su propio origen, como en las pruebas E1 a E5. Hecho el 4 de diciembre, también desde el sitio Angular en Netlify.

**Lo que trajo `main` el 5 de diciembre de 2026** (Ariel, `564ef52` y el merge `759fc71`, traídos a `angular` con `--ff-only`). Las dos decisiones que siguen son de Ariel:
- **El ORM está desplegado desde el 7 de diciembre de 2026** (función `api` v19). `supabase/functions/api/orm.ts` usa Drizzle y solo lee el catálogo. `GET /productos` devuelve lo mismo, byte a byte, que la v18.
- **La migración `20261124120000` de Ariel está aplicada desde el 7 de diciembre de 2026**, junto con `20261207120000`, con `db push --include-all`.

**(f) Paso 3, layout común** (5 de diciembre de 2026):
- **Sin pie de página**, como el sitio React (se quitó el 22 de octubre de 2026, `.claude/plan.md`).
- **El CSS y las fotos son copia del sitio React, tal como quedaron en el commit `e4cd323`** (último que tocó `frontend/assets/css/styles.css` y las imágenes copiadas). Angular no lee nada de `frontend/`. Si allá cambian, hay que volver a copiarlos.
  - CSS: lo global (colores, letras, base, foco y cabecera) en `angular/src/styles.css`; lo de cada componente, en su `.css`.
  - Imágenes en `angular/public/assets/img/`: `logo.png` y los cuatro íconos (`favicon.ico`, `favicon-32.png`, `favicon-192.png`, `apple-touch-icon.png`), 62 486 B en total. Las fotos de cada vista se copian en su paso.
  - La letra Fraunces viene del paquete `@fontsource-variable/fraunces` 5.3.0, la misma versión exacta del sitio React.
- La cabecera es `shared/cabecera` (de `Cabecera.jsx`) y va dentro de `features/store/marco`, con "Saltar al contenido" y el `<main>`. `/admin` no la lleva. La cuenta y la canasta entran en `.nav-acciones` en los pasos 5 y 6.

**(f) Paso 4, inicio y catálogo** (5 de diciembre de 2026):
- **El catálogo sale de la API publicada** (`GET /productos` de la Edge Function v18), con `core/catalogo/catalogo.service.ts` y `HttpClient`. Se pide antes de mostrar la tienda (`resolve` de la ruta) y espera 4 s como mucho. Si la API falla, usa `core/catalogo/productos-respaldo.json`, **copia de `data/productos.json` del commit `e4cd323`**. Las reglas `revisar()` y `normalizar()` son las de `reglasCatalogo.js`.
- **Rutas:** `/tienda` y `/tienda/:categoria` son una sola ruta (`UrlMatcher` en `store.routes.ts`), así el catálogo no se vuelve a crear al cambiar de categoría. La equivalencia con React está en RF-11.
- **Fotos copiadas** (de `e4cd323`): `hero-900.jpg` y `hero-1600.jpg` (460 645 B) y las 60 de `assets/img/productos/` que usan los 30 productos (420 y 840 px; 1 694 608 B). En total, 2 155 253 B.
- **CSS:** cada vista lleva su copia (`inicio.css`, `catalogo.css`, `ficha-producto.css`, `fondo-dibujo.css`). Esos componentes van con `ViewEncapsulation.None` para que las reglas sirvan tal cual (usan `.con-puntero`, `body.is-vista`...). Las piezas que comparten varias vistas (rótulo, titular, frase, enlace con ola, foto en arco y sello, filete doble) van en `src/styles.css`, que carga antes, para que las reglas de cada vista les ganen como en React. Por eso el límite de CSS por componente de `angular.json` (`anyComponentStyle`) sube de 4/8 kB a 12/16 kB: el de la tienda mide 10 kB.
- **Comprobado en Chrome contra el sitio React publicado** (inicio y tienda, a 1280 y 390 px): los estilos computados de cada elemento coinciden. Quedan cuatro diferencias, a propósito o pendientes:
  1. **La frase de la portada va en cursiva**, como se ve en React. React tiene `.portada-frase { font-style: normal }`, pero no hace efecto porque `.frase` viene después en el mismo archivo. Se quitó de la copia para que se vea igual. Si se quería recta (dice el comentario: 27 de octubre de 2026), hay que arreglarlo en los dos sitios.
  2. **`.tamano` con `tabular-nums`**: es lo que pide el CSS fuente. En el CSS que publica React, el minificador pone `font-variant-numeric` antes de `font:` y el atajo lo anula. Solo cambiaría el ancho de los dígitos de los botones de tamaño.
  3. **La pastilla de "Filtrar por" salta** a la categoría elegida en lugar de viajar (React lo hace con Motion, `layoutId`).
  4. **Con Atrás y Adelante entre categorías**, el foco vuelve al título, pero la tienda no recupera el desplazamiento de esa entrada, como hace React (`posicionTienda`).
- Llegaron en el paso 6: el corazón de favoritos y la cuenta en la cabecera. El control de cantidad llegó en el paso 5. El aviso de que falta una foto (React lo sabía por `import.meta.glob`) no se migró: Angular no sabe qué archivos hay en `public/`.

**(f) Paso 5, la canasta** (5 de diciembre de 2026):
- **Decisión de Efraín:** el paso 5 es la canasta entera; confirmar, pagar y el comprobante pasan al paso 6. En React no se paga sin una cuenta con el correo verificado, y `POST /pedidos` pide sesión, así que no se podían probar antes del login.
- **Qué hay:**
  - el "− n +" de cada ficha (con el número que se escribe, el tope de 100 y cada tamaño como su propia línea);
  - el botón de la canasta, en la cabecera en la computadora y flotando abajo en el teléfono;
  - el panel, con preguntas antes de quitar o vaciar;
  - la barra de deshacer, que se va sola a los 12 s y se para mientras tiene el foco o el puntero;
  - "Ir a pagar", que saca la hoja "Inicia sesión para pagar", como React sin sesión.
- **Dónde:**
  - `core/pedido/pedido.ts`: el estado y sus acciones, copia del reductor de `estado/pedido.js` y de las reglas de `servicios/guardado.js`;
  - `core/pedido/pedido.service.ts`: lo guarda en cada cambio;
  - `features/store/canasta/`: el control, el botón, el panel, las hojas, la barra y `canasta.service.ts`, que reparte el foco entre ellos.
- **Lo guardado es compatible con React:** la misma clave de `localStorage` (`eltradicional-pedido`), el mismo formato y la misma cookie de "se guardó hoy a las…" (`eltradicional-guardado`, en `StorageService`). Un pedido a medias de un sitio se abre en el otro si comparten dominio.
- **CSS:** copia de `frontend/assets/css/styles.css` y `src/estilos/vistas.css` del commit `e4cd323`. Las reglas se sacaron con un script que respeta las llaves y los `@media`; cada archivo lleva en su cabecera las líneas de origen:
  - `control-cantidad.css`, `boton-canasta.css` y `canasta.css`, sin encapsular;
  - los botones `.button` en `src/styles.css`, porque los usarán también el pago y la cuenta;
  - fuera quedan, hasta su paso, las reglas del pago (`.checkout`, el desglose, la entrega), de la cuenta y de las bandas oscuras.
- **La cabecera recibe el botón por `<ng-content>`** desde el marco de la tienda: así `shared/cabecera` no depende de la tienda. En el paso 6, la cuenta entra igual.
- **Comprobado en Chrome contra el sitio React publicado**, a 1280 y 390 px. Se siguieron los mismos pasos en los dos: añadir dos veces, abrir, preguntar, quitar, deshacer, "Ir a pagar", Escape y Escape. Coinciden los textos, el foco en cada paso, lo guardado y los estilos computados. Quedan tres diferencias:
  1. **Al abrir la canasta, Angular lleva el foco a la X**, como dice el código de React. El React publicado lo deja en el `body` (visto con movimiento reducido): el panel todavía está escondido cuando React le da el foco.
  2. **`tabular-nums`** en el contador, la cantidad y el subtotal de cada línea: la misma causa que en el paso 4 (el minificador de React lo anula).
  3. **Sin Motion:** el número del botón entra, pero no se ve salir el viejo; las líneas no entran ni salen deslizándose, y el botón no se hunde al pulsarlo. Los "+1", el destello y el brinco de la canasta sí están (son CSS y Web Animations).
- **Lo que quedó para el paso 6** (hecho en (f)):
  - los dos botones de la hoja "Inicia sesión para pagar" llevan a `/cuenta/entrar` y `/cuenta/crear`, que hoy dan la 404;
  - "Guardar como mi canasta predeterminada" sale solo con sesión;
  - confirmar, pagar y el comprobante (`PedidoService.cumplir()` ya está).

**(f) Paso 6, la cuenta, el login y el pago** (5 de diciembre de 2026):
- **Qué hay:** login propio contra `/auth/*` de la API v18 (entrar, crear la cuenta, verificar el correo con 6 casillas, recuperar la contraseña en 3 pasos), la ficha de la cuenta en la cabecera, Mis datos, Mis pedidos (con el resumen en SQLite y "Descargar en CSV"), Mis favoritos (y el corazón de cada ficha), Mi canasta predeterminada, Forma de pago, `/confirmar` (entrega, pago simulado de 1,5 s, factura, `POST /pedidos`, IndexedDB y EmailJS) y `/comprobante`.
- **Dónde:**
  - `core/auth/`: `AuthService` (la sesión), `auth.interceptor.ts` (Bearer solo a `environment.apiUrl`; un 401 fuera de `/auth/` cierra la sesión), `auth.guards.ts` (`sesionGuard`, `sinSesionGuard`, `pendienteGuard` y `rolGuard` para `canMatch`) y `jwt.ts` (lee `exp`, `sub` y `roles`; la firma la mira la API);
  - `core/api.ts` (`pedirApi` con su espera), `core/cuenta/` (reglas, favoritos, canasta predeterminada, SQLite, CSV), `core/pedido/` (`cobro.ts`, `pedidos.service.ts`, `pedir-otra-vez.ts`), `core/almacenamiento/historial.ts` (IndexedDB), `core/correo.ts` (EmailJS) y `core/admin/panel.service.ts` (`GET /admin/yo`, para enseñar "Panel" en la ficha);
  - `features/cuenta/` (las páginas y sus piezas: marco, campo, casillas, reglas de la clave) y `features/pedido/` (confirmar, comprobante y sus guards).
- **El token:** se guarda con `StorageService.guardarSeguro` (AES-GCM en `sessionStorage`, sin cambiar el algoritmo) y vive en una signal para el interceptor y los guards. Se carga con `provideAppInitializer` antes de la primera navegación y se mira si venció al arrancar y en cada `NavigationStart`. Los roles del token son solo para la interfaz.
- **Formularios reactivos:** entrar, crear, Mis datos y recuperar usan `FormGroup`/`FormControl` con las reglas de React como validadores (`shared/formularios/validadores.ts`); lo que se manda pasa por `limpiarLinea` (sin caracteres de control ni espacios de más). Los errores salen en los mismos momentos que en React (al dejar el campo o al enviar).
- **Lo guardado es compatible con React:** `eltradicional-cuenta`, `tradicional:favoritos:<correo>`, `tradicional:canasta-fija:<correo>`, `eltradicional-pendiente`, `eltradicional-envio-clave`, `eltradicional-recibo` y la base IndexedDB `eltradicional`/`pedidos`.
- **Diferencias con React que pone la API** (React hablaba con Supabase Auth):
  1. **Recuperar:** la API comprueba el código junto con la clave nueva (`/auth/recuperar/verificar`). El paso del código solo mira el largo, los 10 minutos y los 5 intentos; si el código no era, se sabe al cambiar la clave y se vuelve a las casillas con un intento menos. El texto "Código correcto." del tercer paso se quitó, porque todavía no se sabe.
  2. **"Enviar otro código" al verificar** vuelve a llamar a `/auth/registro`, que pide la contraseña: se guarda solo en memoria. Si se recargó la página, se pide volver a escribir los datos.
  3. **La dirección al crear la cuenta:** la API no la recibe en el registro; se guarda con `PUT /cuenta` justo después de verificar.
  4. **Entrar con una cuenta sin verificar** da el 401 genérico de la API; React reenviaba el código y llevaba a verificar.
- **Sin Motion**, como en los pasos 3 a 5: el ✓ de los requisitos, los errores, el cambio de paso de recuperar, "Guardado ✓" y la apertura de cada pedido aparecen sin animar.
- **CSS:** `cuenta.css` (lo carga `MarcoCuenta`) y `pedido.css` (lo carga `CabezaPedido`), sin encapsular; los campos, los avisos, la ficha de la cuenta y el corazón, en `src/styles.css`. El presupuesto de CSS por componente subió a 20/24 kB en `angular.json`: las dos hojas son de páginas enteras.
- **sql.js 1.17.0** (la misma de React) se carga con `import()` solo en Mis pedidos; su `.wasm` lo copia el build a `/sqljs` y va en `allowedCommonJsDependencies` para que el build no avise.
- **Probado:**
  - `ng test`: 75 de 75 (jwt, reglas, cobro, pedir otra vez y la sesión con el interceptor y los guards);
  - **recorrido en Chrome contra Supabase local** (`angular/pruebas/recorrido.mjs`, con `ng serve --configuration local`): tienda, corazón sin sesión, "Ir a pagar", crear la cuenta, código de mailpit, pago, comprobante, Mis pedidos con el resumen en SQLite, corazón con sesión, salir, clave mala, entrar, recargar con la sesión y recuperar la contraseña. Todo bien, sin errores de consola. EmailJS cortado en la prueba.
  - Hecho el 7 de diciembre: se entró en la API publicada con una cuenta de Administrador.

**(f) Paso 7, el panel (/admin)** (5 de diciembre de 2026):
- **Qué hay:** las 12 secciones del panel de React, con lo mismo que hacen allá: Resumen, Pedidos (avanzar, entregar y cancelar), Productos (disponible, recomendado y precios), Inventario (con el kárdex de cada material), Compras (proveedores, lo que vende cada uno y órdenes de compra), Bodega (recibir), Producción (tandas), Ajustes (reportar y aprobar), Equipo (alta, cargo y sueldo, acceso al panel, baja), Facturas (anular y clientes), Nómina (roles de pago) y Contabilidad (asientos y saldos).
- **Dónde:** `features/admin/`:
  - `panel.ts` + `panel.html`: las pestañas según los permisos de `GET /admin/yo` (`PanelService`, del paso 6) y la sección de la dirección;
  - `ruta-admin.ts`: `/admin` y `/admin/<sección>` son una sola ruta (como la tienda), así el panel no se rehace al cambiar de pestaña. La sección llega como `input()` por `withComponentInputBinding`. Una sección que no existe cae en la 404; en React llevaba al inicio;
  - `sin-panel.ts`: lo que ve una cuenta de cliente en `/admin`;
  - `comun/`: `Carga` (lo de `useCarga.js`), `Llamada` (trabajando y error de cada botón), `Seccion` y `Cargando`, `Confirma` (el "¿Seguro?" que React repetía en 8 sitios) y `admin.css` (copia de `src/estilos/admin.css`);
  - `secciones/`: una por archivo; Compras se parte en `compras.ts` y `ordenes.ts`, como en React.
- **El guard de rol es `canMatch`** (`rolGuard`) en `store.routes.ts`: sin sesión lleva a entrar; con una de cliente la ruta del panel no coincide y su paquete (126 kB) ni se descarga, y la ruta siguiente enseña `sin-panel`. El rol del token es solo para la interfaz: la API vuelve a mirar el permiso en cada ruta.
- **Ahora va dentro del marco de la tienda, con la cabecera**, como en React (antes de este paso estaba aparte). Por eso se quitó la ruta `admin` de `app.routes.ts` y cambió la prueba de `app.spec.ts`.
- **Formularios reactivos** en todas las altas y cambios (`FormGroup`, y `FormRecord` para las listas de precios y cantidades), con las mismas comprobaciones de React antes de ir a la API; los textos se mandan limpios (`limpiarLinea`). Las reglas de verdad (cédula, RUC, correo, existencias) las pone la base y su mensaje sale tal cual.
- **Foco y lector de pantalla como en React:** el "Sí" recibe el foco al preguntar; Escape o "No" devuelven el foco al botón que preguntó; lo que sale de una lista lleva el foco al título de la sección; lo ocupado es `aria-disabled`; cada cambio se anuncia en la región de avisos.
- `MarcoCuenta` ahora cambia el título de la pestaña cuando cambia su `pestana` (sin mover el foco), para "Pedidos | Panel"; se quitó `ponerPestana()`, que no usaba nadie.
- **Probado:**
  - `ng test`: 78 de 78 (se añadió `admin.spec.ts`: la ruta del panel y los textos de fallo);
  - **recorrido en Chrome contra Supabase local** (`angular/pruebas/panel.mjs`): crea un Administrador **solo en la base local** (con SQL en su contenedor) y una cuenta de cliente. Abre el panel desde la ficha, carga las 12 pestañas, crea un proveedor, le pone lo que vende, crea una orden, la deja con Escape (el foco vuelve) y la aprueba, la recibe en bodega, mueve un pedido, guarda un producto y lo deja como estaba, y comprueba un precio mal escrito. Con la cuenta de cliente, `/admin` dice que no; sin sesión, lleva a entrar. Sin errores de consola. `recorrido.mjs` sigue pasando (lo común de los dos está en `pruebas/comun.mjs`).
  - No se comparó con el panel del React publicado: pide una cuenta del personal en producción.

**(f) Paso 8, nosotros, contacto y formularios reactivos** (5 de diciembre de 2026):
- **`/nosotros` y `/contacto`** (`features/store/nosotros`, `features/store/contacto`), migradas de `Nosotros.jsx` y `Contacto.jsx` con su CSS copiado de `vistas.css` y `styles.css` (cada regla con su línea de origen). Lo que comparten va en `src/styles.css`, igual que el botón ámbar, que antes estaba en `inicio.css`.
- **Piezas nuevas en `shared/`:**
  - `sello`: antes estaba dentro de la foto en arco;
  - `estado-abierto`: va sobre un `<span>`, porque el CSS lo busca como hijo directo;
  - `avisos-local`, `contactos`, `enlace-llegar`;
  - la gavilla y la mazorca en los dibujos de fondo;
  - el icono de WhatsApp.
- **El horario:** `core/horario.service.ts` es un solo reloj que se pone al día cada minuto, como `useHorario.js`; `horario.ts` ahora da el día de la semana y `estadoDelPie`.
- **Avisos del local:** `core/avisos-local.ts` lee Firestore por REST (solo lectura, 4 s de espera). Si no contesta, no se muestra nada. El proyecto y la clave web de Firebase son públicos, los mismos de `frontend/vite.config.js`, y van en los `environment`.
- **Los enlaces que se animan al entrar** ("Conoce nuestro local", "Ver en el mapa") van escritos en la vista y no con `app-enlace-llegar`: `.sube-en-orden` anima a los hijos directos, y un componente sin caja no se movería.
- **Formularios reactivos:**
  - `/confirmar` es un `FormGroup` con tres bloques (entrega, tarjeta y factura) y la forma de pago. Las reglas de `cobro.ts` son sus validadores, y lo que no se pide se deshabilita (un control deshabilitado no se valida). Lo escrito se guarda limpio (`limpiarLinea` / `limpiarTexto`, con su tope), y la cédula se queda en cifras.
  - Mi canasta predeterminada y Forma de pago dejaron `ngModel` y `(change)`. El producto elegido se comprueba contra la lista de hoy: un valor puesto a mano en la página no entra.
  - Los filtros de la tienda y el control de cantidad siguen con señales: no son formularios que se envíen.
- **Arreglado de paso:** `app-campo-pago` y `app-campo-cuenta` dejaban el `id` también en su caja, así que había dos elementos con el mismo id y el foco al primer error iba a la caja, que no lo recibe.
- **Probado:**
  - `ng test`: 83 de 83 (se añadió `core/horario.spec.ts`: el horario, los avisos con `fetch` simulado y la limpieza);
  - `pruebas/paginas.mjs` (nuevo): nosotros y contacto a 1440, 1024, 800 y 390 px. Comprueba el título, el foco, "hoy", la insignia, los avisos en orden (Firestore simulado), el mapa que se activa con un clic y se suelta, que no haya desborde y que nosotros quepa en una pantalla;
  - `pruebas/recorrido.mjs` amplía confirmar: a domicilio sin dirección, la factura a otro, la cédula, la tarjeta agrupada y mal escrita, el vencimiento y la dirección limpia en el comprobante. También cubre la canasta predeterminada y la forma de pago. `panel.mjs` sigue pasando.

**(f) Paso 9, responsive y accesibilidad** (5 de diciembre de 2026):
- **El globo de ayuda** (`shared/globo`, una sola vez en `app.ts`), como `Globo.jsx`:
  - lo pide cualquier cosa con `data-tip` (la canasta, el corazón, el + y el −, la ficha de la cuenta);
  - con el ratón sale tras medio segundo quieto, con el teclado al momento;
  - se puede llevar el cursor encima para leerlo y Escape lo esconde sin cerrar la canasta (WCAG 1.4.13);
  - faltaba desde el paso 3: las plantillas ya tenían los `data-tip`, pero nadie los leía.
- **axe-core por todo el sitio** (`pruebas/axe.mjs`, contra Supabase local):
  - 31 estados a 1280 y a 390 px: tienda, canasta abierta, cuenta vacía y con errores, confirmar con errores, comprobante, las 12 pestañas del panel como Administrador y la 404;
  - **sin hallazgos**. Antes de medir espera a que acaben las entradas animadas: a media entrada el contraste sale bajo y no es real.
- **Comparado con React caja por caja:**
  - un script fuera del repo abre las dos versiones (React con `vite` en local, sin tocar `frontend/`) y compara la posición y el tamaño de cada elemento con clase;
  - cubre inicio, nosotros, contacto, tienda, una categoría, entrar, crear y recuperar a 1440, 1024, 800 y 390 px, y la canasta abierta a 1440 y 390;
  - **ahora coinciden con menos de 4 px** en todo. Las páginas con sesión no se compararon, porque el React local entra en la base publicada.
- **Lo que esa comparación y axe encontraron, ya arreglado** (eran reglas de React que no se copiaron, o selectores que dejaron de casar):
  - "Mostrar" la contraseña salía debajo del campo y no dentro (faltaba `.ver-clave`, `styles.css` 946-947);
  - de 900 px para abajo el menú no se apretaba (`styles.css` 638) y en el teléfono le faltaba el color del panel (668);
  - en el teléfono, lo último de cada página quedaba debajo de la canasta flotante (`vistas.css` 723). En nosotros y contacto la regla va al final de su CSS: el CSS de cada página se carga después de `styles.css` y la pisaba;
  - con colores forzados no se marcaba la página actual del menú (`styles.css` 1404);
  - faltaba la regla general de "reducir movimiento" (`styles.css` 986-988): había desplazamiento suave y algunas animaciones seguían;
  - el botón "Guardar los cambios" no iba a todo lo ancho: el CSS lo busca como hijo directo del pie y estaba dentro de `<app-boton-guardar>`. Ahora el componente va sobre el mismo `<button>` (`button[app-boton-guardar]`);
  - "Volver a mis datos" medía 19 px de alto pegado al botón (WCAG 2.2, 2.5.8). Ahora mide 44 px; **esto no está en React**, que tiene el mismo enlace.
- **Cómo se buscó lo que faltaba:** un script compara cada regla de los CSS de React con los de Angular, solo las que usan clases de las plantillas Angular. Lo que queda sin copiar está adaptado o es a propósito:
  - `section[id]` en vez de la lista de ids;
  - `.portada-frase`, explicado en `inicio.css`;
  - `body.is-vista`, pisado por la regla de la vista.
- **Probado:**
  - `ng test` 83 de 83;
  - `paginas.mjs`, que ahora también cubre el globo, menos movimiento y colores forzados;
  - `recorrido.mjs`, `panel.mjs` y `axe.mjs`, todos en verde.

**(f) Paso 10, pruebas, build y README** (5 de diciembre de 2026):
- **Ninguna página de React sin su equivalente:** las 16 de `frontend/*.html` tienen su ruta en Angular (la tabla está en `angular/README.md`). También están la canasta (el panel flotante), la 404 y el aviso de `/admin` para una cuenta de cliente.
- **Pruebas:**
  - `ng test`: 87 de 87, sin avisos. El paso 10 añadió `features/store/paginas.spec.ts`: nosotros, contacto (el día de hoy, la insignia, el mapa) y el globo de ayuda;
  - en Chrome contra Supabase local: `recorrido.mjs`, `panel.mjs`, `paginas.mjs` y `axe.mjs`, los cuatro en "Todo bien.".
- **`ng build` de producción limpio, sin avisos:** el paquete inicial pesa 333,82 kB (89,22 kB comprimido), y cada página y el panel se cargan aparte.
- **`angular/README.md`** reemplaza al que trae el CLI: cómo ejecutarlo (contra la API publicada o la local), construirlo y probarlo, dónde está cada cosa y la equivalencia de rutas con React.
- **Hecho el 7 de diciembre:** se entró en la API publicada con una cuenta de Administrador.

**(g) Para revisar** (el flujo como producto vendible). El 7 de diciembre se corrigió el texto de Mis pedidos y se agregó en Equipo cómo ligar la cuenta; lo demás pasó a `PENDIENTES.md`:
- Una página `/producto/:id` con la foto grande, la descripción, los tamaños y el precio. Hoy el detalle es solo la ficha.
- Con el respaldo (`data/productos.json`) la tienda puede mostrar como disponible algo que en la base está agotado. Como producto, conviene avisar "catálogo sin conexión" y no dejar pagar hasta que vuelva la API.
- La canasta vive solo en el navegador (`localStorage`): quien entra con su cuenta en otro dispositivo no la encuentra, y la canasta no se entera si un producto se agota mientras espera.
- Recuperar la contraseña pide el código y después la clave, pero la API los comprueba juntos: un código mal escrito se descubre recién al cambiar la clave. Una ruta que compruebe solo el código haría el flujo más claro.
- "Enviar otro código" al verificar vuelve a registrar la cuenta y necesita la contraseña; tras recargar la página no se puede pedir otro sin escribir todo de nuevo. Una ruta `/auth/reenviar` lo arreglaría.
- Entrar con una cuenta sin verificar dice "correo o contraseña no son correctos": quien olvidó verificar no sabe qué pasa.
- Mis pedidos dice "Quedan guardados en este navegador y en ninguna otra parte", pero ahora también vienen de la base (`GET /pedidos`): el texto ya no es cierto.
- Favoritos y canasta predeterminada viven solo en el navegador, por correo: en otro dispositivo la cuenta no los tiene.
- En el panel, una orden de compra pide que la cuenta esté ligada a un empleado ("Tu cuenta no está ligada a un empleado..."). El dueño se entera recién al crear la orden; convendría avisarlo al entrar a Compras, o ligarlo desde Equipo.
- Solo la confirmación de Pedidos se retira sola a los 8 s; las de órdenes, ajustes, nómina, facturas y contabilidad se quedan. Sería más claro que todas se portaran igual.
- Productos dice que un cambio "tarda hasta un minuto" en verse en la tienda (la memoria del catálogo): quien cambia un precio no sabe cuándo ya se ve.
- Una pestaña del panel que no existe (`/admin/otra`) da la 404 en Angular y llevaba al inicio en React; ninguna de las dos dice "esa sección no existe".

- Contacto da el horario fijo y "En feriados nacionales cerramos", pero no dice cuáles; el sitio ya los calcula (`horario.ts`). Una lista de los próximos feriados evitaría el viaje en vano.
- El WhatsApp de contacto es un número de ejemplo (`+593 99 000 0000`), igual que en React: hay que poner el real antes de vender.
- En confirmar, el correo opcional de la factura no se valida (React tampoco lo hace): uno mal escrito se descubre cuando la factura no llega.
- Los avisos del local se cambian en la consola de Firebase. Quien atiende ya usa el panel; tenerlos en el panel sería un lugar menos que aprender.

- En el sitio React, "Volver a mis datos" (forma de pago, mis pedidos y el panel) mide 19 px de alto junto al botón de guardar: axe lo marca (WCAG 2.2, 2.5.8). En Angular ya se corrigió.
- El CSS copiado de React depende del orden en que se carga (una regla posterior pisa a la anterior con el mismo peso). En Angular el CSS de cada página llega después de `styles.css`, así que una regla de teléfono del global puede perder contra la de la página, como pasó con nosotros y contacto. Al tocar el CSS conviene revisar el orden, o subir el peso de las reglas de `@media`.

**(h) Inventario por insumos, compras, pagos y kárdex** (SRS del 7 de diciembre de 2026). Lo que ya había se corrigió o se completó; no se recreó nada:
- **Base: `supabase/migrations/20261207120000_inventario_compras_pagos_kardex.sql`**, con su reversa en `supabase/reversas/`. `bd/BD_EL_TRADICIONAL.sql` no cambia, igual que con 20261201.
  - **Unidades:** cada una tiene unidad base y contenido (`UMI_CodigoBase`, `UMI_Contenido`). Por ejemplo, kg = 1000 g y el saco de 50 kg = 50000 g. Hay dos unidades nuevas: el paquete de 500 g (`paq500`) y el botellón de 20 L (`bot20`).
  - **Factor de conversión:** `MAT_FactorConversion` lo calcula la base cuando las dos unidades del material tienen la misma base. Solo se escribe a mano en un caso como "se compra por unidad y se usa en gramos". La unidad de producción siempre es g, ml o u.
  - **Materiales:**
    - Un perecible solo usa FEFO o FIFO.
    - No puede haber dos materiales con el mismo nombre, sin importar las mayúsculas.
    - Una unidad no cambia si ya hay lotes, recetas u órdenes en la vieja.
  - **Recetas:** `CAT_ConReceta` marca las categorías cuyas recetas se editan en el panel; hoy solo Panes.
  - **Condiciones de pago:** cada proveedor tiene sus días de crédito (`PVD_DiasCredito`; 0 es de contado).
  - **Órdenes de pago:**
    - El asiento de la compra se hace al recibir, no al aprobar, y solo por lo que llegó.
    - Cada recepción recibida crea su orden de pago (`ORDENES_PAGO`). Vence a los días de crédito del proveedor.
    - Se paga con `ABONOS`, y cada abono deja un asiento de origen `PAG`.
    - El total, lo pagado, el saldo y el estado (Pendiente, Parcial o Pagado) salen de `VW_ORDENES_PAGO`.
    - Las órdenes aprobadas antes de este cambio conservan su asiento y no lo repiten.
  - **Estado de la orden de compra:** `VW_ORDENES_COMPRA_ESTADO` da Borrador, Emitida, Recibida parcialmente, Recibida totalmente o Cancelada.
  - **Recepciones:**
    - Si llega menos de lo pedido, el resto puede quedar en otra recepción pendiente (`p_esperar`).
    - Lo pendiente se puede cancelar.
  - **Kárdex:** `VW_KARDEX` usa la orden de compra como documento. Suma al final el saldo en valor, el método, la unidad, la recepción y el proveedor del lote.
  - **Permisos nuevos** del Administrador: `pagos.registrar`, `recetas.gestionar` y `materiales.gestionar`.
  - **No choca con 20261124 (Ariel):** no toca `FN_ORDENES_PRODUCCION_APROBAR` ni `FN_CANTIDAD_TEXTO`. El inventario se sigue descontando al producir, no al vender.
- **API:**
  - `GET /admin/kardex?desde=&hasta=&material=&tipo=&proveedor=&metodo=`;
  - `GET`, `POST` y `PUT` en `/admin/materiales`, y `POST /admin/materiales/metodo` (el método para todo un tipo de material);
  - `POST /admin/unidades`;
  - `GET /admin/recetas` y `PUT /admin/recetas/PRO/TAM`;
  - `GET /admin/pagos` y `POST /admin/pagos/OPA…`;
  - `PUT /admin/proveedores/PVD… { diasCredito }`;
  - `POST /admin/recepciones/RCP… { esperarResto }` y `POST /admin/recepciones/RCP…/cancelar`.
  - Lo que manda el sitio React sigue valiendo igual.
- **Panel de Angular (16 pestañas):**
  - **Pestañas nuevas:**
    - Kárdex: filtros y capas de costo vigentes, con el orden de salida de cada una;
    - Insumos: materiales, unidades y método de costeo, por material o por tipo;
    - Recetas: también la auditoría de las otras categorías;
    - Pagos: por pagar, lo vencido y los abonos, con su confirmación.
  - **Compras:**
    - condiciones de pago del proveedor;
    - precio editable en cada línea de la orden;
    - agregar a la orden un material que el proveedor aún no vende;
    - crear un proveedor nuevo mientras se arma la orden;
    - el estado del SRS y las órdenes de pago de cada orden;
    - "Ya no llega lo que falta".
  - **Bodega:** "Esperar el resto".
  - **Producción:** antes de registrar, muestra lo que saca la tanda, lo que falta y lo que queda bajo el mínimo. Al registrar, da el costo y avisa de lo que quedó bajo el mínimo.
- **Auditoría de categorías** (en la base de `bd/`; en producción puede haber más productos):
  - Dulces es de elaboración propia. Galletas, Suspiros y las tres rebanadas tienen receta, que no se edita en el panel.
  - Alfajor, Brownie, Quesadilla, Tarta de frutas y Tres leches no tienen receta.
  - En Bebidas frías, la Avena polaca es de elaboración propia: su receta lleva leche, avena, azúcar y canela. Las demás bebidas son de reventa.
  - Para editar esas recetas en el panel basta con `UPDATE CATEGORIAS SET CAT_ConReceta = TRUE WHERE CAT_Slug = '…'`. Así se haría con Dulces; la Avena polaca pediría separarla de las bebidas de reventa.
  - En Panes, Cacho, Empanada de queso y jamón e Injerto no tienen receta: no se puede registrar su producción hasta ponérsela en Recetas. En local, la prueba le puso una a Pan integral.
- **Pruebas** (Supabase local):
  - `npm run probar`: 18 de 18;
  - `npm run probar-fase3`: 61 de 61;
  - `npm run probar-inventario`: 35 de 35.
    - Este último recorre el Paso 4 del SRS por la API y da OP-001 de $125,00 Pendiente a 30 días, con 3 entradas de kárdex.
    - El lote de Pan Base cuesta $6,15 por FIFO y la harina queda en 96 kg.
    - También prueba la reversa, que deja el esquema idéntico según `pg_dump`.
  - `ng test`: 98 de 98;
  - `ng build`: limpio;
  - en Chrome: `recorrido.mjs`, `panel.mjs` (ahora también paga la orden y busca la compra en el kárdex) y `axe.mjs` (0 hallazgos).
- **Producción** (confirmado por Efraín y hecho el 7 de diciembre de 2026), en este orden:
  1. un respaldo nuevo como en (a);
  2. la regresión de los dos sitios;
  3. `npx supabase db push --linked --dry-run --include-all`, que debe listar 20261124 y luego 20261207, en ese orden;
  4. `npx supabase db push --linked --include-all`;
  5. el deploy de la función como en (e).

  Las dos migraciones se aplican en orden de fecha, la de Ariel primero. El estado final es el mismo que se probó en local (`bd/` ya trae 20261124, más 20261201 y 20261207).
- **Vuelta atrás** (anotada antes del deploy del 7 de diciembre):
  - **API:** la v18 es `supabase/functions/api/` del commit `0ae0a1f`, que tiene `index.ts` y `deno.json`, sin el ORM.
    - Su copia lista para desplegar está en `C:\Users\Efrain\respaldos-el-tradicional\2026-12-07\api-v18\`, con su `supabase/config.toml`.
    - Para redesplegarla: `npx supabase functions deploy api --no-verify-jwt --project-ref ugscqizansixnsuzljtu --workdir C:/Users/Efrain/respaldos-el-tradicional/2026-12-07/api-v18`.
    - Otra forma: `git show 0ae0a1f:supabase/functions/api/index.ts` y lo mismo con `deno.json`, en una carpeta con esa estructura.
    - Se hace de inmediato si `/productos` o `/auth/login` fallan después del deploy.
  - **Base:**
    1. Correr `supabase/reversas/20261207120000_inventario_compras_pagos_kardex.sql` contra producción. Es una sola transacción. No corre si ya hay abonos, y se pierden las órdenes de pago y las unidades nuevas.
    2. Después: `npx supabase migration repair --status reverted 20261207120000 --linked`.
    3. Antes de correrla, la API tiene que volver a la v18, porque la API nueva llama a funciones que la reversa borra.
    - La 20261124 de Ariel no tiene reversa: solo mejora el mensaje de producción, así que se queda.
  - **Respaldo de antes del cambio:** `C:\Users\Efrain\respaldos-el-tradicional\2026-12-07\` (roles, esquema, datos y auth).
- **Resultado en producción** (7 de diciembre de 2026):
  - **Antes:** respaldo, regresión de React (42 de 43 en la corrida completa; `tienda-mandos` falló una vez y pasó 3 de 3 al repetirlo; usa un Supabase falso) y una revisión de solo lectura de los materiales de producción (sin factores, unidades, nombres ni perecibles que la migración rechazara).
  - **`db push --linked --include-all`:** aplicó `20261124120000` (la de Ariel) y `20261207120000`, salida 0.
    - Verificado en solo lectura: la última migración es `20261207120000`; existe `ORDENES_PAGO`; están los 3 permisos nuevos; las recetas editables son las de `panes`; 9 unidades tienen base; `FN_CANTIDAD_TEXTO` está; `anon` no entra.
  - **`functions deploy api`:** **v19**, `verify_jwt: false`. Lleva el ORM del catálogo (`orm.ts`, de Ariel) y las rutas del inventario.
  - **Comprobado después:**
    - `/productos` da 200 con 30 productos, idéntico byte a byte a la v18;
    - `/auth/login` con una clave mala da 401;
    - las rutas nuevas (`/admin/kardex`, `pagos`, `recetas`, `materiales`, `POST /admin/pagos/OPA…`) dan **401** sin sesión, igual que las viejas del panel ("Inicia sesión otra vez");
    - el 403 es para una cuenta sin permiso, probado en local.
  - **Tiendas en Chrome:** 30 de 30 productos y 0 errores de consola en las tres.
    - Pages (React) y Netlify Angular piden `/productos` a la Edge Function v19.
    - Netlify React los pide a su API de Render (`/api/productos`), que este cambio no toca.
  - **Después (7 de diciembre):** Efraín revisó el panel en producción y se subió a `main`.

**(i) Cierre del 8 de diciembre de 2026.** Cada bloque se publicó en `main` en línea recta (`--ff-only`), con `ng build` sin avisos, `ng test` en verde y las pruebas en Chrome:
- **Errores abiertos de la auditoría** (`e1c4eae`), sin cambios de base:
  - Tienda: Tab sigue el orden que se ve; Entrar dice por qué pide la sesión; un comprobante cerrado lleva a Mis pedidos con aviso; el globo «Uno más» no sale con el dedo; el mapa de Contacto carga al tocarlo y salen los próximos feriados; el correo de la factura se valida; aviso de catálogo sin conexión.
  - Panel: los códigos y los costos en palabras («Orden de compra n.º 12», «$0.90 el kg»); el Resumen dice el periodo de cada cifra; ninguna confirmación se retira sola; la cuenta sin ligar se explica; una sección que no existe lo dice.
- **Paso 4** (`2cd7c0d`): Prisma comparado con la base real, en una copia local y sin escribir en producción. El esquema nuevo rompía 11 de las 24 pruebas del backend (su base de prueba sale de `bd/`), así que el esquema no cambió y la diferencia quedó en `backend/README.md`. `npm audit` del backend quedó en cero (cross-spawn 7.0.6 → 7.1.2). PRO031 ya no existe (hay 30 productos). USU0000006 sigue activo: no hay manera de desactivar una cuenta sin una función y una ruta nuevas (pregunta abierta en `PENDIENTES.md`).
- **Paso 5** (`2a00527`): el agente auditor recorrió el sitio publicado como cliente, como Administrador y como Empleado (Mateo), a 1280 y 390 px, incluido el pago con tarjeta. No hubo nada que bloquee. Se corrigió:
  - el kárdex se ve en tarjetas cuando su caja es angosta y muestra los movimientos de 50 en 50;
  - lo que se hace en Pedidos queda a la vista y el menú se pone al día;
  - los demás códigos (pagos, bodega, producción, lotes) se dicen en palabras;
  - una sección sin permiso dice por qué;
  - la factura incompleta apaga Pagar;
  - el nombre del titular y el de la factura piden un nombre de verdad;
  - para retirar no se manda la dirección;
  - el resumen del cliente no cuenta los cancelados;
  - los nombres accesibles contienen el texto visible.
- **Punto 8** (`4961747`), probado antes de publicarlo:
  - **Sesión entre pestañas:** las pestañas se hablan por `BroadcastChannel`. Una pestaña nueva toma la sesión de otra y la guarda cifrada. Entrar en una abre las demás y salir en una las cierra todas.
  - **Canasta, predeterminada y favoritos en la cuenta:** se guardan en `/cuenta/guardado`, con la regla para juntarlos en `core/cuenta/guardado-cuenta.ts`.
  - **Pruebas:** `ng test` 138 y `pruebas/sesion.mjs` (14).
- **Paso 6:** `README.md` (los conteos de pruebas y los códigos de la presentación: tarjetas de prueba, Suspiros agotado a propósito, las 8 facturas anuladas) y `PENDIENTES.md` (solo lo abierto).

### 10.5 Lo que NO debe hacerse

- `main` solo avanza en línea recta hasta `angular` (`--ff-only`, sin merge, rebase ni `--force`) y solo cuando Efraín lo decide. Un push a `main` publica en Pages, y desde el 4 de diciembre también en Netlify (los dos sitios) y Render.
- No cambiar `supabase/config.toml` de la raíz para probar: lo de las pruebas va en `supabase/pruebas-locales/supabase/config.toml`.
- No usar el `JWT_SECRET_API` de producción en local: el `.env` de `pruebas-locales` lleva uno de prueba.
- No desplegar `index.ts` ni aplicar otra migración sin un respaldo nuevo como el de (a), y sin repetir antes las pruebas locales (`probar` y `probar-fase3`) y la regresión del sitio React.
- Hasta el 7 de diciembre, esta lista decía que no se tocaran el ORM de `GET /productos` y la migración `20261124120000`, que estaban sin commitear en `main`. Ya están commiteados en `angular` y en producción (10.4 h).
- No subir respaldos, `.env`, secretos, volcados ni `node_modules`. Commitear por nombre de archivo, nunca con `git commit -a` ni `git add .`.
- No cambiar los algoritmos (bcrypt, HS256, AES-GCM) sin consultar (sección 9).
- No escribir las palabras que rechaza el CI (ver el paso "Validar catalogo, fotos y textos" de `.github/workflows/ci-cd.yml`), ni en comentarios.

### 10.6 Qué hace el CI con la rama `angular`

`.github/workflows/ci-cd.yml` corre en un push a **cualquier** rama:

- `validate`: build del sitio React en `frontend/`, revisión del catálogo y prueba de humo.
- `backend`: pruebas de `backend/` en PGlite.

Los jobs `empaquetar` y `deploy` (GitHub Pages) llevan `if: github.event_name == 'push' && github.ref == 'refs/heads/main'`, así que **en `angular` no publican nada**.

Ningún job aplica migraciones ni despliega funciones de Supabase. El CI todavía no construye `angular/` ni corre `supabase/pruebas-locales/` (necesitan Docker): esas pruebas se corren a mano antes de cada push.

**La prueba de humo fallaba a veces en el CI** (ee18303, los tres intentos de e2d0849 y el primero de a6d1846; en local pasaba siempre), siempre en "la cuenta no quedó con la sesión de Supabase abierta".

- **Primer intento (`605f477`), solo en la prueba:** pensamos que la prueba leía `localStorage` antes de tiempo, así que ahora espera a la cuenta y a la sesión (`esperaQue`, hasta 3 s) y el mensaje dice cuál faltó. **No lo arregló**: en a6d1846 volvió a fallar con `cuenta=false sesion=true`. La sesión de supabase-js sí estaba; la copia de la cuenta (`eltradicional-cuenta`) no se escribía nunca.
- **La causa, en el sitio:** al verificar el código, `meter()` (`frontend/src/estado/SesionProvider.jsx`) despachaba `dentro`, y la copia la escribía un `useEffect` que corre después de pintar. Pero `Verificar.jsx` navega enseguida a `cuenta.html` con una carga real (`window.location.assign`). Si el hilo principal va lento, la página se va antes de que corra el efecto. En `cuenta.html` la cuenta se lee de la API al arrancar, y eso a propósito no se reescribe. Resultado: la persona entra bien, pero el navegador se queda sin la copia local (la que sirve sin red y para ofrecer "entrar" en vez de "crear").
- **Reproducido en local** con un caso temporal (no está en el repo) que retrasa 300 ms el planificador de React (`MessageChannel`) solo al escribir el código: **4 de 4 sin la copia**; sin el retraso, 4 de 4 con ella.
- **Arreglo:** `meter()` escribe la copia al momento (`guardarCuenta`) antes de despachar, sin esperar al efecto. Sirve igual para verificar y para entrar. Con el mismo retraso: **4 de 4 con la copia**; `humo` y los 43 casos en verde. La espera de `605f477` en la prueba se queda, porque si algo falla, el mensaje dice qué faltó.
- **En `main` desde el 4 de diciembre de 2026: `32d0aeb`**, con `--ff-only`, en `upstream` y `origin` (`efra` igual). CI de `main` en verde al primer intento (humo 10 de 10, con `deploy`). Pages sirve `main-B9cI1MZ-.js`, el mismo bundle que el build local con el arreglo; Netlify publicó `32d0aeb`. Comprobado en los dos sitios publicados entrando con la cuenta de prueba: `cuenta.html` muestra el nombre y el teléfono, y en `localStorage` están las dos claves (`eltradicional-cuenta` con el correo de la cuenta y la sesión de supabase-js).

Fuera de GitHub Actions (desde el 4 de diciembre todos publican la rama `main` del fork `voidholic/Panaderia`):

- **Render** (`render.yaml`, `autoDeploy: true`, cuenta de Efraín): `el-tradicional-api`, rama `main`.
- **Netlify, sitio React** (`netlify.toml` de la raíz, base `frontend/`): `el-tradicional-panaderia`, rama `main`.
- **Netlify, sitio Angular** (`angular/netlify.toml`, base `angular/`): `el-tradicional-angular`, rama `main`. Netlify lee el `netlify.toml` del directorio base, así que los dos sitios no se pisan.
- La rama `angular` no publica nada; para publicar, `main` avanza hasta ella con `--ff-only`.

### 10.7 Preguntas que quedaron

Se usó Angular 22.3.0, la estable de entonces, y no se implementó "Recordarme". Las dos preguntas siguen en `PENDIENTES.md`.

### 10.8 Prompt de arranque para Claude Code

Ya no hace falta: la migración está cerrada. Para seguir, leer `README.md`, `PENDIENTES.md` y `.claude/CLAUDE.md`.
