# Panadería El Tradicional

Plataforma web de una panadería de Tena. Tiene dos caras:

- **La tienda**, para los clientes: catálogo, canasta, pedido con pago simulado,
  comprobante, cuenta (Mis datos, Mis pedidos, favoritos, canasta
  predeterminada y forma de pago).
- **El panel**, para quien lleva el local (`/admin`): ventas y pedidos,
  productos, insumos, recetas, producción, inventario y kárdex, compras,
  recepción en bodega, pagos a proveedores, facturas, contabilidad, equipo y
  nómina.

Proyecto final de Desarrollo en Plataformas.

> Material de referencia del proyecto, no texto para entregar en un informe.

## Las partes

| Parte | Qué es | Carpeta |
|---|---|---|
| **Tienda y panel (Angular)** | El sitio actual: Angular 22, componentes standalone y signals | [`angular/`](angular/) |
| **API** | Una Edge Function de Supabase (Deno): catálogo, cuentas con login propio y todo el panel | [`supabase/functions/api/`](supabase/functions/api/) |
| **Base de datos** | PostgreSQL en Supabase: tablas, reglas, triggers y funciones con la lógica del negocio | [`supabase/migrations/`](supabase/migrations/) · [`bd/`](bd/) |
| **Sitio React anterior** | La primera versión (React + Vite). Sigue publicada y funcionando | [`frontend/`](frontend/) |
| **API Express** | La API del sitio React en Netlify (Express + Prisma, en Render) | [`backend/`](backend/) |
| **Firestore** | Los avisos del local de la página de contacto | [`firebase/`](firebase/) |

## Enlaces publicados

| Qué | Dirección |
|---|---|
| **Sitio Angular** (tienda y panel) | https://el-tradicional-angular.netlify.app |
| Panel | https://el-tradicional-angular.netlify.app/admin (pide una cuenta del equipo) |
| Sitio React en GitHub Pages | https://arielnoob24.github.io/Panaderia/ |
| Sitio React en Netlify (con la API Express) | https://el-tradicional-panaderia.netlify.app |
| API: catálogo | https://ugscqizansixnsuzljtu.supabase.co/functions/v1/api/productos |
| API Express: salud | https://el-tradicional-api.onrender.com/api/salud (Render gratis se duerme: la primera petición tarda ~1 min) |
| Repositorio | https://github.com/arielnoob24/Panaderia (fork: https://github.com/voidholic/Panaderia) |
| CI | https://github.com/arielnoob24/Panaderia/actions |

Paneles de los servicios: Netlify, Render y Firebase son de Efraín; Supabase
(proyecto `ugscqizansixnsuzljtu`) es de Ariel.

## Cómo funciona

```
Navegador ──► Angular (Netlify) ──► Edge Function api (Supabase) ──► PostgreSQL (Supabase)
               │                      login propio: bcrypt + token HS256
               └─ la sesión va cifrada (AES-GCM) en sessionStorage
```

- La tienda pide el catálogo a `GET /productos` y, si la API no responde en
  4 s, usa una copia que viene con el sitio.
- El login es de la propia API (`/auth/*`): contraseñas con bcrypt y un token
  HS256 que el sitio guarda cifrado.
- Cada ruta del panel vuelve a revisar en la base el permiso de quien llama:
  esconder una pestaña no protege nada.
- Las reglas del negocio están en la base (funciones `FN_*`): validaciones,
  inventario por lotes, costos por método (lo que caduca antes, lo que entró
  antes, lo último que entró o el promedio), asientos contables y auditoría.
- El inventario se descuenta al **producir** (con la receta), no al vender.
  Cada compra recibida en Bodega deja su orden de pago.

## Cómo ejecutarlo en tu máquina

Hace falta Node 24 y, para la base local, Docker.

**Solo la tienda y el panel, contra la API publicada:**

```sh
cd angular
npm ci
npm start                 # http://localhost:4200
```

**Todo en local (base, API y sitio), sin tocar producción:**

```sh
cd supabase/pruebas-locales
npm ci
npm run levantar-funciones   # Supabase local en Docker
npm run probar               # carga la base como producción
npm run probar-inventario    # aplica la migración del inventario
npm run funciones            # en otra consola: sirve la API
cd ../../angular
npx ng serve --configuration local --port 4200   # en otra consola
```

Al terminar: `npm run apagar` en `supabase/pruebas-locales`.

**El sitio React anterior:**

```sh
npm run instalar && npm run dev    # desde la raíz (trabaja en frontend/)
```

## Pruebas

| Qué | Cómo | Cuántas |
|---|---|---|
| Angular, unitarias | `cd angular && npx ng test --watch=false` | 138 |
| Angular en Chrome: recorrido del cliente | `node angular/pruebas/recorrido.mjs` (con todo local levantado) | 49 comprobaciones |
| Angular en Chrome: el panel | `node angular/pruebas/panel.mjs` (después del recorrido) | 79 |
| Angular en Chrome: las páginas | `node angular/pruebas/paginas.mjs` | 85 |
| Angular en Chrome: sesión entre pestañas y lo guardado en la cuenta | `node angular/pruebas/sesion.mjs` | 14 |
| El CSS que depende del orden de carga | `node angular/pruebas/css-orden.mjs` | sin choques |
| Accesibilidad (WCAG 2.2 AA, axe) | `node angular/pruebas/axe.mjs` | 0 hallazgos |
| Base y API local | `npm run probar`, `probar-fase3`, `probar-inventario`, `probar-ligar`, `probar-produccion` en `supabase/pruebas-locales` | 18, 61, 35, 7 y 10 |
| Sitio React | `npm run probar` desde la raíz | 43 |
| API Express | `cd backend && npm run probar` | 24 |

El CI de GitHub (`.github/workflows/ci-cd.yml`) valida y publica el sitio
React en Pages con cada push a `main`. Netlify publica el sitio Angular y el
React, y Render la API Express, también desde `main`.

## Para la presentación (producción, 8 de diciembre de 2026)

**Tarjetas de prueba** (el pago es simulado: no se cobra nada; cualquier
fecha futura y cualquier nombre):

| Marca | Número | CVV |
|---|---|---|
| Visa | 4242 4242 4242 4242 | 3 cifras |
| Visa de 13 cifras | 4222 2222 2222 2 | 3 cifras |
| Mastercard | 5555 5555 5555 4444 o 2223 0031 2200 3222 | 3 cifras |
| American Express | 3782 822463 10005 | 4 cifras |

Un número con una cifra cambiada (por ejemplo 4242 4242 4242 4241) no pasa
el algoritmo de Luhn y apaga el botón Pagar.

**Lo que está así a propósito:**

- **Suspiros** está agotado (existencia 0): enseña cómo la tienda no deja
  pedir algo que no hay.
- **8 facturas anuladas** (001-001-000000001, 002, 003, 004, 006, 008, 009
  y 010), con el motivo «Emitida antes del pago»: desde el 8 de diciembre la
  factura se emite al pagar. Siguen válidas la 005 (ET-42RF), la 007
  (ET-NQ3H) y la 011 (ET-B8TF). La 012 (ET-TYB2) se anuló porque el pedido se
  canceló.
- **Pedidos de prueba:** ET-B8TF pagado (factura 011); ET-QBJN, ET-WVG6,
  ET-WQ3V y ET-TYB2 cancelados.
- **Jamón** (MAT030) en «Carnes y embutidos» y **Agua potable** (MAT031, en
  ml) para las recetas; los mínimos de stock ya están ajustados.

## Datos de la demo (producción, 7 de diciembre de 2026)

El flujo del SRS se hizo en el panel publicado con la cuenta de
Administrador; las compras para llenar la bodega, con las mismas rutas de la
API que usa el panel. **Ninguna orden de pago está pagada**: el pago se
registra en la presentación.

| Paso | Códigos | Qué quedó |
|---|---|---|
| 1. Proveedor | PVD0000003 | «Molinos Industriales S.A.», RUC 1791234561001, crédito a 30 días |
| 2. Orden de compra | OCO0000003 | Harina 2,2 qq a $40,8233 ($0,90/kg) y levadura 5 kg a $5,00: $114,81 (IVA 0 %). El agua no se pidió: ese día no había insumo de agua en ml (hoy está Agua potable, MAT031) |
| 3. Recepción y pago | RCP0000003, OPA0000001 | Orden de pago Pendiente por $114,81, vence el 6 de enero de 2027; lotes LMA0000003 (harina, $0,0009/g) y LMA0000004 (levadura, $0,005/g) |
| 4. Producción | ORP0000008 | 50 Pan redondo, $5,31; la harina salió de LMA0000003 |
| Más compras | OCO0000004–06, RCP0000004–06, OPA0000002–04 | Proveedor nuevo PVD0000004 «Lácteos Amazonía Cía. Ltda.» (lácteos, huevos, jamón), «damián» (sal, vainilla, chocolate, avena, grageas) y Molinos otra vez: 1 qq de harina a $0,95/kg (lote LMA0000015), segunda capa del kárdex |
| Una tanda de cada pan | ORP0000009–17 | 10 de cada pan con receta; cada una descontó su receta exacta, por capas en orden |

Para mostrar FIFO: en Kárdex, filtrar Harina de trigo. Las salidas siguen
saliendo de LMA0000003 ($0,90/kg) mientras tenga; la capa de $0,95/kg
(LMA0000015) espera su turno.

## Estructura de carpetas

```
angular/                   el sitio actual (tienda y panel)
  src/app/core/            servicios: API, sesión, catálogo, pedido, panel
  src/app/features/        store/ (tienda), cuenta/, pedido/, admin/ (panel)
  src/app/shared/          piezas comunes (cabecera, formularios, fotos)
  pruebas/                 pruebas en Chrome: recorrido, panel, axe
  netlify.toml             cómo lo construye y publica Netlify
supabase/
  functions/api/           la API (index.ts) y el ORM del catálogo (orm.ts)
  migrations/              los cambios de la base, en orden
  reversas/                cómo deshacer cada migración reciente
  pruebas-locales/         la base y la API en Docker, con sus pruebas
bd/BD_EL_TRADICIONAL.sql   el esquema base en un solo script
frontend/                  el sitio React anterior (Vite)
backend/                   la API Express + Prisma del sitio React en Netlify
firebase/                  reglas de Firestore
.github/workflows/         el CI
netlify.toml, render.yaml  despliegue del sitio React y de la API Express
MIGRACION_ANGULAR.md       historia de la migración de React a Angular
PENDIENTES.md              lo que falta hoy
```

## Lo que está simulado

- **El pago:** la tarjeta se valida en el navegador y no se cobra; nunca se
  guarda.
- **La factura:** se emite en la base con sus asientos, pero no va al SRI.
- **Los datos del panel:** los empleados, proveedores y compras que se ven
  son de demostración.
