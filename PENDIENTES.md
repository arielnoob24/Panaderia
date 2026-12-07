# Pendientes

Solo lo que falta hoy (7 de diciembre de 2026). Lo hecho está en
[`MIGRACION_ANGULAR.md`](MIGRACION_ANGULAR.md) y en el historial de git.

> Material de referencia del proyecto, no texto para entregar en un informe.

## Por decidir o aplicar

1. **Tipo de insumo para carnes y embutidos:** no existe y la API no deja crearlo; el «Jamón» (MAT030) quedó en «Lácteos y huevos».
2. **Prisma contra la base real** (solo el sitio React en Netlify usa la API
   Express). Comparar sin escribir:
   `cd backend && node --env-file=.env node_modules/prisma/build/index.js migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`.
   Las migraciones desde `20261201120000` saldrán como diferencia esperada.
   No correr `migrate dev`, `deploy` ni `reset` contra Supabase.
3. **Antes de presentar el sitio React de Netlify:** abrir
   https://el-tradicional-api.onrender.com/api/salud 2–3 minutos antes
   (Render gratis se duerme).
4. **El globo de Netlify** en el sitio Angular: la canasta ya sube para no
   quedar tapada, pero se puede apagar en Netlify (configuración del sitio).
5. **Preguntas al profesor:** ¿acepta Angular 22.3.0 (la versión usada)? ¿Se acepta "Recordarme" con `localStorage`? Hasta que lo confirme, no se implementa.
6. **Agua para las recetas:** solo existen las botellas de reventa («Agua de 1 L», «Agua de 500 ml», en unidades y por paca), así que la línea de 100 000 ml de agua del SRS no se pudo comprar. Propuesta: un insumo «Agua potable» en ml, comprado por botellón de 20 L (5 botellones = 100 000 ml, $2,00 cada uno), IVA 0 %, PROM.
7. **Mínimos de stock exagerados** (propuesta, sin aplicar): Leche entera 10 000 → 3 000 ml, Huevos 60 → 30 u (una cubeta), Mantequilla 2 000 → 1 000 g, Queso fresco 2 000 → 1 000 g, Avena 2 000 → 500 g, Chocolate en barra 1 000 → 500 g, Galleta molida y Queso crema 1 000 → 500 g, Agua de 500 ml 24 → 12 u.

## Lo que encontró el flujo del SRS en producción (7 de diciembre)

| Gravedad | Dónde | Cómo se repite | Qué pasa | Propuesta |
|---|---|---|---|---|
| detalle | Proveedores, nuevo | Panel → Compras → Proveedores → Nuevo, elegir el cantón | Solo salen los cantones de Napo: «Molinos Industriales S.A.» (PVD0000003) dice Quito en la dirección y quedó en Tena | Cargar los cantones de las demás provincias (migración de datos) |
| detalle | Compras, orden | Abrir una orden con harina por quintal | La línea dice «2,2 quintales» y el aviso de lo que falta dice «2,2 qq» | Usar la misma forma en las dos |
| detalle | Producción | Registrar una tanda | El aviso de arriba y la nota de la tarjeta dicen lo mismo; solo la nota trae el código ORP | Dejar uno solo, con el código |
| detalle | Kárdex | Ver las salidas de una tanda (ORP0000009, Cacho × 10) | Cada fila se redondea a centavos: las 7 filas suman $2,13 y la tanda costó $2,11 (exacto en la base) | Mostrar el valor con 4 decimales, como el costo unitario, o explicarlo en la ayuda |

## Casos borde del login (anotados en la migración, sin implementar)

- **`/auth/verificar`:** si el código pasa pero falla guardar la cuenta en `USUARIOS` o su credencial, la cuenta queda verificada en Supabase Auth sin fila propia. Reintentar da "código mal", entrar da el 401 genérico y registrarse da 409. Propuesta: completar la cuenta al entrar (como `traerCuenta` en React).
- **`/auth/recuperar/verificar`:** con la cuenta en Auth pero no en `USUARIOS`, el código se gasta y responde 500 sin cambiar la clave.

## Mejoras de producto anotadas en la migración

- Una página `/producto/:id` con la foto grande, la descripción y los tamaños.
- Con el catálogo de respaldo (sin API), avisar "catálogo sin conexión" y no dejar pagar algo que en la base está agotado.
- La canasta, los favoritos y la canasta predeterminada viven solo en el navegador: en otro equipo no están.
- Recuperar la contraseña comprueba el código junto con la clave nueva: un código mal escrito se descubre al final. Falta una ruta que compruebe solo el código.
- "Enviar otro código" al verificar necesita la contraseña otra vez; tras recargar no se puede pedir otro. Falta `/auth/reenviar`.
- Entrar con una cuenta sin verificar dice "correo o contraseña no son correctos".
- Solo la confirmación de Pedidos se retira sola a los 8 s; las de órdenes, ajustes, nómina, facturas y contabilidad se quedan.

## Errores de la auditoría del 7 de diciembre que siguen abiertos

Gravedad: **molesta** (estorba el uso) o **detalle**. Los que bloqueaban ya
están corregidos.

| Gravedad | Dónde | Cómo se reproduce | Qué pasa | Qué debería pasar |
|---|---|---|---|---|
| molesta | Sesión | Entrar y abrir el sitio en otra pestaña | Pide entrar otra vez: la sesión vive cifrada en `sessionStorage`, por pestaña | Decidir si se comparte entre pestañas sin perder el cifrado |
| molesta | Tienda | Ordenar por precio y recorrer con Tab | El foco sigue el orden original, no el que se ve (se ordena con CSS `order`) | Que el orden del documento siga al que se ve |
| molesta | Facturas | Ver Panel → Facturas | Hay facturas de pedidos «Pendiente de pago» | Revisar en qué momento se emite la factura |
| detalle | Panel | Kárdex, Bodega, Contabilidad | Se ven códigos internos (OCO0000001, RCP…, ASI…, cuentas 1.1.01.01) | Mostrarlos como «Compra n.º 1» o en letra pequeña |
| detalle | Kárdex | Ver el costo unitario de la harina | Sale por gramo ($0.00002) | Mostrarlo por kilo o por la unidad de compra |
| detalle | Producción y recetas | Ver Huevos en una receta | «0,05 u de Huevos» (fracción de huevo por unidad de pan) | Mostrar también lo que lleva una tanda de 20 |
| detalle | Recetas | Ver «Otras categorías» | Las Bebidas frías tienen receta propia pero no se editan ahí | Habilitar la categoría o explicarlo |
| detalle | Recetas | Abrir el editor de un pan sin receta | El primer insumo propuesto es «Agua de 1 L» | Proponer Harina de trigo |
| detalle | Datos en producción | Compras, Facturas | Proveedor «Prueba», «damián» en minúscula, cliente «Prueba Integración», 200 kg de azúcar a $3.96 | Limpiarlos o corregirlos antes de la demostración |
| detalle | Resumen | Abrir el panel | «Ventas del mes», «Por entregar» y «Lo más vendido» usan periodos distintos sin decirlo | Poner el periodo junto a cada cifra |
| detalle | Teléfono, Kárdex | Abrir el kárdex a 390 px | La tabla se desplaza de lado | Una vista en tarjetas en el teléfono |
| detalle | Páginas con sesión | Abrir /cuenta/canasta sin sesión | Lleva a «Iniciar sesión» sin decir por qué | Un aviso: «Inicia sesión para ver tu canasta» |
| detalle | Comprobante | Abrir /comprobante sin pedido; buscarlo en Mis pedidos | Va a la portada sin aviso; no se puede volver a ver | Avisar y enlazar el comprobante desde Mis pedidos |
| detalle | Ficha de producto | Escribir -3, 999 o «abc» en la cantidad | Queda 3, baja a 100 sin aviso, o quita el producto | Avisar el límite y no quitar el producto |
| detalle | Recuperar contraseña | Abrir la página | La explicación va antes de la instrucción | Poner primero qué hacer |
| detalle | Cerrar sesión | Cerrar sesión con productos en la canasta | La canasta sigue llena; el orden elegido no queda en la dirección | Decidir si se vacía; llevar el orden en la dirección |
| detalle | Teléfono, ficha | Añadir un producto | El globo «Uno más» tapa el corazón de favoritos | Moverlo |
| detalle | Contacto | Abrir /contacto | Tarda ~7 s por el mapa | Cargar el mapa al acercarse o con un clic |
