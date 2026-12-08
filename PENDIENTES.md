# Pendientes

Solo lo que falta hoy (8 de diciembre de 2026). Lo hecho está en
[`MIGRACION_ANGULAR.md`](MIGRACION_ANGULAR.md) (10.4, letra i) y en el
historial de git.

> Material de referencia del proyecto, no texto para entregar en un informe.

## Por decidir (Efraín)

1. **Desactivar la cuenta USU0000006** (cliente activo de las pruebas). No
   hay función en la base ni ruta en la API para desactivar una cuenta
   (`USU_Activo`): hace falta una migración, una ruta y desplegar la API.
   No se hizo sin tu permiso.
2. **El pedido ET-3D9H** ($1,20, efectivo al retirar) está «Pendiente de
   pago» y no se sabe quién lo hizo. Cancelarlo desde el panel o dejarlo.
3. **El globo de Netlify** tapa contenido en el sitio Angular. Se apaga en
   Netlify (configuración del sitio → Netlify Drawer / badge).
4. **Preguntas al profesor:** ¿acepta Angular 22.3.0? ¿Se acepta
   "Recordarme" con `localStorage`? Hasta que lo confirme, no se implementa.
5. **Antes de presentar el sitio React de Netlify:** abrir
   https://el-tradicional-api.onrender.com/api/salud 2–3 minutos antes
   (Render gratis se duerme).

## La base y los datos (no se tocaron en este cierre)

| Dónde | Qué pasa | Propuesta |
|---|---|---|
| Ajustes | El WhatsApp de la tienda está en el código (`shared/contactos/contactos.ts`) | Una tabla de ajustes de la tienda y su ruta; Ajustes lo edita |
| Compras y Producción | `FN_CANTIDAD_TEXTO` dice «2,2 qq» y la línea «2,2 quintales» | Devolver el nombre largo de la unidad |
| Datos de prueba | Proveedor «Prueba», «damián» en minúscula, cliente «Prueba Integración», 200 kg de azúcar a $3,96 | Corregirlos desde el panel o con una migración de datos |
| Proveedores | «Molinos Industriales S.A.» (PVD0000003) dice Quito y quedó en Tena (ya hay cantones de Pichincha) | Cambiarle el cantón en Compras → Proveedores → Editar |

## Casos borde del login (sin implementar)

- **`/auth/verificar`:** si el código pasa pero falla guardar la cuenta en
  `USUARIOS`, la cuenta queda verificada en Supabase Auth sin fila propia.
  Propuesta: completar la cuenta al entrar (como `traerCuenta` en React).
- **`/auth/recuperar/verificar`:** con la cuenta en Auth pero no en
  `USUARIOS`, el código se gasta y responde 500 sin cambiar la clave.

## Mejoras de producto

- Una página `/producto/:id` con la foto grande, la descripción y los tamaños.
- Cerrar sesión deja la canasta llena; el orden elegido en la tienda no va
  en la dirección.
- El aviso de «Deshacer» tapa el texto de la hoja de Entrar en el teléfono.
- Producción: el aviso de arriba y la nota de la tarjeta dicen lo mismo.
