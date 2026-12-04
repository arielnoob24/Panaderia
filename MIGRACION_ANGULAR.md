# Migración de la web de Panadería a Angular (Reto 3) – instrucciones específicas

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
| RF-07 | Inicio, catálogo y detalle de producto | `[Supuesto]` |
| RF-08 | Carrito y confirmación de pedido | `[Supuesto]` |
| RF-09 | Registro de usuario y formularios (contacto) con validación | `[Supuesto]` |
| RF-10 | Panel admin: CRUD de productos y consulta de pedidos | `[Supuesto]` |
| RF-11 | Rutas equivalentes a las páginas actuales; rutas separadas para tienda y admin (`/admin`) | `[Supuesto]` |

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

## 8. Preguntas pendientes (pregúntamelas cuando llegues al paso relacionado)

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

### Propuestas, pendientes de aprobación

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
> Al día el 3 de diciembre de 2026: la Fase 3 (pendiente d) está hecha y probada en local.

### 10.1 Qué está hecho

Todo en la rama **`angular`** de `arielnoob24/Panaderia`, que sale de `b7f859f` (el mismo commit que `main` en GitHub y que la Edge Function desplegada, v16).

- Para Ariel ese repo es `origin`.
- En la máquina de Efraín es **`upstream`**: su `origin` es el fork `voidholic/Panaderia`, que no tiene `angular`. Allí se pushea con `git push upstream angular`.

| Fase | Qué | Commit | Verificación |
| --- | --- | --- | --- |
| 1 | Migración `supabase/migrations/20261201120000_usuarios_roles_y_credenciales.sql`: `USUARIOS_ROLES`, `CREDENCIALES`, `FN_CREDENCIALES_GUARDAR`, `FN_CREDENCIAL_DE`, `FN_SESION_VALIDA` (con tolerancia de 5 s) y los triggers de transición. Su reversa en `supabase/reversas/` (fuera de `migrations/` a propósito, para que nunca se aplique sola). | `a4c9d24` y el commit de traspaso que trae este documento | **18 de 18** pruebas en Supabase local (Docker): las 17 originales y la de la tolerancia. La reversa deja el esquema `public` idéntico byte a byte (`pg_dump --schema-only`) y Supabase Auth sigue funcionando. |
| 2 (paso 2 del plan) | Proyecto Angular 22.3.0 en `angular/`: standalone, sin zone.js, `OnPush`, TypeScript estricto, tienda y `/admin` con lazy loading, 404, `environment.ts`/`environment.prod.ts` y `HttpClient` con fetch. `StorageService`: `sessionStorage` cifrado con AES-GCM y clave no extraíble en IndexedDB. | `a4c9d24` | `ng test`: **19 de 19**. `ng build`: sin errores ni avisos. Repetido el 3 de diciembre con Node 26.3.0 (Angular 22 lo admite; el CI usa 24.15.0). |
| 3 (pendiente d) | `/auth/*` y `quienLlama` por `iss` en `supabase/functions/api/index.ts`, sobre la v16. Dependencias exactas en `deno.json`: `jose` 6.2.18 y `bcryptjs` 3.0.2. Detalle en 10.4 (d). | `ee18303` (runtime local), `2291eec` (`quienLlama`), `509fcef` (login), `3f7314d` (registro), `7b255fb` (clave y recuperar) y el commit de este traspaso (pruebas en el repo) | En Supabase local: **60 de 60** (`npm run probar-fase3`) y la Fase 1 sigue en **18 de 18**. Cubren las 10 pruebas de 10.4 (tabla en 10.4). Peor caso de CPU de bcrypt en una petición: 133 ms. |

Las pruebas están en `supabase/pruebas-locales/` para poder repetirlas: `fase1.mjs` y `fase3.mjs` (con sus secciones en `fase3/`).

### 10.2 Qué NO se ha tocado en producción

- **La base:** la migración no está aplicada. Producción sigue con sus 20 migraciones, la última `20261102215300_agregar_tres_leches`.
- **`index.ts`:** la Edge Function `api` desplegada sigue en la v16, sin `/auth/*`. El `/auth/*` está solo en la rama `angular` y se probó solo en local.
- **Los secrets:** `JWT_SECRET_API` todavía no existe.
- **El despliegue:** el sitio React en GitHub Pages y Netlify y el backend de Render siguen igual. La rama `angular` no publica nada (ver 10.6).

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
npm run probar-fase3          # Fase 3: 60 pruebas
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

### 10.4 Pendientes, en orden

| # | Qué | Quién | Por qué espera |
| --- | --- | --- | --- |
| a | **Respaldo de la base** con `supabase db dump`, desde una red que no bloquee los puertos 5432/6543. Los archivos van **fuera del repo**. | Ariel | La red de Ariel bloquea esos puertos. Sin respaldo no se aplica nada (paso c). |
| b | **Poner `JWT_SECRET_API`** en los secrets de Supabase, sin pasarlo por chats ni por el repo. | Ariel | Es un secreto. Lo necesita la Fase 3 en producción (no para probar en local). Sin él, la función desplegada no rompe el sitio React, pero `/auth/login`, `/auth/verificar`, `/auth/clave` y recuperar responden 500 y ningún token propio vale. |
| c | **Aplicar la migración en producción** y verificarla con consultas de solo lectura. | Ariel, o Efraín con su aprobación | Solo después de (a). |
| d | ✅ **Fase 3:** `/auth/*` en `supabase/functions/api/index.ts`, probado en local. | Efraín | **Hecho el 3 de diciembre de 2026** (ver 10.1 y "(d) Lo que quedó"). Quedan dos casos borde, anotados abajo y sin implementar. |
| e | **Desplegar la función** `api`. | Efraín, con aprobación de Ariel | Solo después de (a), (b) y (c), y de una regresión del sitio React. Tiene dos verificaciones obligatorias (abajo). |
| f | **Pasos 3 a 10 del plan** (sección 6). El paso 2 está hecho. | Efraín | El paso 6 (AuthService, interceptor y guards) ya puede usar `/auth/*` contra Supabase local. Los pasos 3 a 5 se pueden adelantar. |

**Lo que sigue para Ariel, en orden.** Nada de esto lo puede hacer Efraín sin él:

1. **(a)** Sacar el respaldo con los comandos de abajo, desde una red que no bloquee 5432/6543, y guardarlo **fuera del repo**.
2. **(b)** Poner `JWT_SECRET_API` con el comando de abajo. Lo genera y lo sube sin mostrarlo.
3. **(c)** `db push --dry-run`: tiene que listar **solo** `20261201120000`. Después, `db push` y las consultas de verificación.

Luego avisa a Efraín para (e).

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
- **CORS:** ya admite `http://localhost:4200` (regla `LOCAL`) y `https://arielnoob24.github.io` (`PUBLICADA`). No hay que tocarlo.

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
- **Sesiones de Supabase al cambiar la clave:** en el GoTrue local, `updateUserById` con `password` ya cierra todas las sesiones de Supabase de la cuenta (pruebas D4 y D12). No se agregó código para eso; hay que comprobarlo en producción en (e).
- **CPU de bcrypt:** se mide en la función y se escribe en el registro (`auth bcrypt N ms` y `auth bcrypt-hash N ms`), no en una cabecera. Peor caso en local: 76 ms comparar + 57 ms hashear.

**Cómo quedan cubiertas las 10 pruebas** (`npm run probar-fase3`, 60 de 60):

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
| 10 | CORS desde `localhost:4200` y Pages; bcrypt por debajo de 2 s de CPU | E1 a E5 (preflight y respuestas de las 6 rutas `/auth/*`, directo a edge-runtime); F1 |

**Casos borde pendientes** (anotados, sin implementar; se cubren juntos):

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

**(e) Despliegue**, solo después de (a), (b) y (c), y de la regresión del sitio React (`npm run probar` en `frontend/`: entrar, comprar, la cuenta y el panel con una cuenta de prueba):

```sh
npx supabase functions deploy api --no-verify-jwt --project-ref ugscqizansixnsuzljtu
```

**Verificaciones obligatorias después de desplegar**, con una cuenta de prueba:

1. **Cierre de las sesiones de Supabase al cambiar la clave.** En local, `updateUserById` las cierra; en producción hay que comprobarlo:
   1. entrar con la cuenta de prueba (sitio React o `/auth/v1/token`) y guardar el access token y el refresh token;
   2. cambiar la clave con `PUT /auth/clave`;
   3. `GET /auth/v1/user` con el access viejo tiene que dar **403**, y el refresh, **400**.

   Si producción **no** las cierra, se implementa el respaldo: después de `updateUserById`, entrar con la clave nueva en un cliente temporal (`authPublica`) y hacer `signOut({ scope: "global" })`. En local ese respaldo cierra todo: logout 204, access 403 `session_not_found` y refresh 400 `refresh_token_not_found`.
2. **CORS de verdad.** En producción la gateway no tiene el plugin `cors` del Kong local. Hay que comprobar desde `http://localhost:4200` y desde Pages que el `OPTIONS` y las respuestas de `/auth/*` traen su propio origen, como en las pruebas E1 a E5.

### 10.5 Lo que NO debe hacerse

- No mezclar `angular` con `main` (ni merge, ni rebase, ni PR fusionado) hasta que Ariel lo apruebe. Un push a `main` publica en Pages.
- No cambiar `supabase/config.toml` de la raíz para probar: lo de las pruebas va en `supabase/pruebas-locales/supabase/config.toml`.
- No usar el `JWT_SECRET_API` de producción en local: el `.env` de `pruebas-locales` lleva uno de prueba.
- No desplegar `index.ts` ni aplicar la migración sin el respaldo de (a).
- No tocar los cambios sin commitear de la otra sesión en `main`: el ORM de `GET /productos` (`supabase/functions/api/orm.ts` y su `index.ts`) y la migración `20261124120000`.
- No subir respaldos, `.env`, secretos, volcados ni `node_modules`. Commitear por nombre de archivo, nunca con `git commit -a` ni `git add .`.
- No cambiar los algoritmos (bcrypt, HS256, AES-GCM) sin consultar (sección 9).
- No escribir las palabras que rechaza el CI (ver el paso "Validar catalogo, fotos y textos" de `.github/workflows/ci-cd.yml`), ni en comentarios.

### 10.6 Qué hace el CI con la rama `angular`

`.github/workflows/ci-cd.yml` corre en un push a **cualquier** rama:

- `validate`: build del sitio React en `frontend/`, revisión del catálogo y prueba de humo.
- `backend`: pruebas de `backend/` en PGlite.

Los jobs `empaquetar` y `deploy` (GitHub Pages) llevan `if: github.event_name == 'push' && github.ref == 'refs/heads/main'`, así que **en `angular` no publican nada**.

Ningún job aplica migraciones ni despliega funciones de Supabase. El CI todavía no construye `angular/` ni corre `supabase/pruebas-locales/` (necesitan Docker): esas pruebas se corren a mano antes de cada push.

Fuera de GitHub Actions:

- **Render** (`render.yaml`, `autoDeploy: true`, cuenta de Efra) despliega la rama que tenga configurada en su panel. `render.yaml` no fija ninguna. Hay que confirmar en el panel que no sea `angular`. Aun si lo fuera, el backend (`backend/`) no cambia en esta rama.
- **Netlify** (`netlify.toml`) publica `frontend/`. Si Netlify tiene activadas las "branch deploys", podría crear una vista previa de `angular`, pero sería del sitio React, que esta rama no cambia.

### 10.7 Preguntas abiertas

- ¿Qué versión de Angular exige el profesor? Se usó la estable de hoy, 22.3.0.
- ¿Fecha y formato de entrega?
- ¿Se acepta "Recordarme" con `localStorage`? Hasta que se confirme, no se implementa.

### 10.8 Prompt de arranque para Claude Code

```text
Lee MIGRACION_ANGULAR.md entero, en especial la sección 10 (Estado y traspaso), y .claude/CLAUDE.md.
Trabajo en la rama angular (git switch angular). No toques main ni la base de producción.
La Fase 3 (d) está hecha y probada en local. Antes de cambiar nada, corre en supabase/pruebas-locales
npm run probar (18) y npm run probar-fase3 (60), como dice 10.3. Retoma desde el pendiente que te
indique: (f) los pasos 3 a 10 del plan de Angular contra Supabase local, los dos casos borde de 10.4,
o (e) solo si Ariel ya hizo (a), (b) y (c). No despliegues, no apliques migraciones en producción y no
pidas ni escribas secretos reales. Trabaja paso a paso: explica cada cambio y espera mi confirmación
antes del siguiente. Commitea solo tus archivos, por nombre, en la rama angular.
```
