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

> Para quien continúe (Efraín). Todo lo necesario está aquí; no hace falta preguntar a Ariel nada de lo que este documento ya decide.

### 10.1 Qué está hecho

Todo en la rama **`angular`** de `origin`, que sale de `b7f859f` (el mismo commit que `main` en GitHub y que la Edge Function desplegada, v16).

| Fase | Qué | Commit | Verificación |
| --- | --- | --- | --- |
| 1 | Migración `supabase/migrations/20261201120000_usuarios_roles_y_credenciales.sql`: `USUARIOS_ROLES`, `CREDENCIALES`, `FN_CREDENCIALES_GUARDAR`, `FN_CREDENCIAL_DE`, `FN_SESION_VALIDA` (con tolerancia de 5 s) y los triggers de transición. Su reversa en `supabase/reversas/` (fuera de `migrations/` a propósito, para que nunca se aplique sola). | `a4c9d24` y el commit de traspaso que trae este documento | **18 de 18** pruebas en Supabase local (Docker): las 17 originales y la de la tolerancia. La reversa deja el esquema `public` idéntico byte a byte (`pg_dump --schema-only`) y Supabase Auth sigue funcionando. |
| 2 (paso 2 del plan) | Proyecto Angular 22.3.0 en `angular/`: standalone, sin zone.js, `OnPush`, TypeScript estricto, tienda y `/admin` con lazy loading, 404, `environment.ts`/`environment.prod.ts` y `HttpClient` con fetch. `StorageService`: `sessionStorage` cifrado con AES-GCM y clave no extraíble en IndexedDB. | `a4c9d24` | `ng test`: **19 de 19**. `ng build`: sin errores ni avisos. |

Las pruebas de la Fase 1 están en `supabase/pruebas-locales/` (`fase1.mjs`), para poder repetirlas.

### 10.2 Qué NO se ha tocado en producción

- **La base:** la migración no está aplicada. Producción sigue con sus 20 migraciones, la última `20261102215300_agregar_tres_leches`.
- **`index.ts`:** la Edge Function `api` sigue en la v16. No hay `/auth/*`.
- **Los secrets:** `JWT_SECRET_API` todavía no existe.
- **El despliegue:** el sitio React en GitHub Pages y Netlify y el backend de Render siguen igual. La rama `angular` no publica nada (ver 10.6).

### 10.3 Cómo continuar

**Requisitos:** Git, Node 24 (el CI usa 24.15.0) y, para la base local, Docker Desktop.

```sh
git fetch origin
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
npm run levantar              # supabase start sin los servicios que no hacen falta
npm run probar                # 18 pruebas; volcados y resultados en salida/ (ignorada)
npm run apagar                # supabase stop
```

- El script **se niega a correr** si la API no es `http://127.0.0.1:...` o si no está el contenedor `supabase_db_et_pruebas_locales`. Borra y recrea el esquema `public` y las cuentas de la base **local**.
- Para la Fase 3 hace falta además el runtime de funciones, y **todavía no está preparado**: es la primera subtarea de (d).
  - `levantar` excluye `edge-runtime`.
  - `supabase/pruebas-locales/` no tiene carpeta `functions/`.
  - Lo más simple es que esa carpeta tome `../functions/api` (copia o enlace) y que se levante sin excluir `edge-runtime`. Luego:

    ```sh
    npx supabase functions serve api --env-file <archivo .env> --no-verify-jwt
    ```

  - Ese `.env` lleva un `JWT_SECRET_API` **de prueba**, solo local. Cualquier `.env` está ignorado por git.

### 10.4 Pendientes, en orden

| # | Qué | Quién | Por qué espera |
| --- | --- | --- | --- |
| a | **Respaldo de la base** con `supabase db dump`, desde una red que no bloquee los puertos 5432/6543. Los archivos van **fuera del repo**. | Ariel | La red de Ariel bloquea esos puertos. Sin respaldo no se aplica nada (paso c). |
| b | **Poner `JWT_SECRET_API`** en los secrets de Supabase, sin pasarlo por chats ni por el repo. | Ariel | Es un secreto. Lo necesita la Fase 3 en producción (no para probar en local). |
| c | **Aplicar la migración en producción** y verificarla con consultas de solo lectura. | Ariel, o Efraín con su aprobación | Solo después de (a). |
| d | **Fase 3:** `/auth/*` en `supabase/functions/api/index.ts`, probado en local. | Efraín | Es lo siguiente en el código. No depende de (a), (b) ni (c): se hace y se prueba en Supabase local. |
| e | **Desplegar la función** `api`. | Efraín, con aprobación de Ariel | Solo después de (c), de las pruebas de (d) y de una regresión del sitio React. |
| f | **Pasos 3 a 10 del plan** (sección 6). El paso 2 está hecho. | Efraín | El paso 6 (AuthService, interceptor y guards) usa `/auth/*`, así que va después de (d). Los pasos 3 a 5 se pueden adelantar. |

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

**(d) Fase 3: diseño acordado** (sobre `index.ts` v16 de esta rama):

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
- **`supabase/config.toml`:** agregar `[functions.api]` con `verify_jwt = false`, como está desplegada, para que la gateway no rechace el token propio.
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

**(e) Despliegue**, solo después de (c) y de que pasen (d) y la regresión del sitio React (`npm run probar` en `frontend/`: entrar, comprar, la cuenta y el panel con una cuenta de prueba):

```sh
npx supabase functions deploy api --no-verify-jwt --project-ref ugscqizansixnsuzljtu
```

### 10.5 Lo que NO debe hacerse

- No mezclar `angular` con `main` (ni merge, ni rebase, ni PR fusionado) hasta que Ariel lo apruebe. Un push a `main` publica en Pages.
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

Ningún job aplica migraciones ni despliega funciones de Supabase. El CI todavía no construye `angular/`.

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
Retoma desde el pendiente (d), la Fase 3: implementa /auth/* en supabase/functions/api/index.ts
según el diseño de 10.4, y pruébalo SOLO contra Supabase local (supabase/pruebas-locales),
con las 10 pruebas de la lista. No despliegues, no apliques migraciones en producción y no pidas ni
escribas secretos reales. Trabaja paso a paso: explica cada cambio y espera mi confirmación
antes del siguiente. Commitea solo tus archivos, por nombre, en la rama angular.
```
