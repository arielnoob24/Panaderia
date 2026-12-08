// ---- Recorrido del panel (/admin), en Chrome, contra Supabase LOCAL ---------
//   (lo mismo que recorrido.mjs para levantar la API y el sitio)
//   node pruebas/panel.mjs
//
// Crea dos cuentas en la base LOCAL: una que pasa a Administrador (con SQL en
// el contenedor de la base local, nunca en producción) y una de cliente. Con
// la del Administrador abre las 16 pestañas y recorre el flujo de compras
// (proveedor, lo que vende, orden, aprobar con su confirmación, recibir en
// bodega, la orden de pago que deja y pagarla, y su entrada en el kárdex), mueve un pedido, guarda un producto y deja una pregunta con
// Escape (el foco vuelve al botón). La tarjeta de secciones: sus filas, los
// estados que cambian con la compra, lo que ve un Empleado y el botón del
// teléfono. Con la de cliente, /admin dice que no.
import { SITIO, abrirNavegador, cuentaNueva, ok, psql, terminar } from './comun.mjs';

const CLAVE = 'Prueba123';
const admin = await cuentaNueva('panel', CLAVE);
// Administrador y ligado al primer empleado activo (una orden de compra lo pide).
psql(`UPDATE usuarios SET rol_codigo = (SELECT rol_codigo FROM roles WHERE rol_nombre = 'Administrador'),
  emp_codigo = (SELECT emp_codigo FROM empleados WHERE emp_activo ORDER BY emp_codigo LIMIT 1) WHERE usu_correo = '${admin}';`);
const cliente = await cuentaNueva('cliente', CLAVE);
const empleado = await cuentaNueva('empleado', CLAVE);
psql(`UPDATE usuarios SET rol_codigo = (SELECT rol_codigo FROM roles WHERE rol_nombre = 'Empleado') WHERE usu_correo = '${empleado}';`);

// Una cédula válida y nueva en cada corrida (provincia 17, dígito verificador
// por módulo 10): la base no deja dos proveedores con la misma.
function cedulaNueva() {
  const d = [1, 7, 0, ...String(Date.now()).slice(-6).split('').map(Number)];
  const suma = d.reduce((s, x, i) => { const v = i % 2 ? x : x * 2; return s + (v > 9 ? v - 9 : v); }, 0);
  return d.join('') + ((10 - (suma % 10)) % 10);
}

const { navegador, pagina, errores } = await abrirNavegador();
const enRuta = (ruta) => pagina.waitForURL((u) => new URL(u).pathname === ruta);
const foco = () => pagina.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent?.trim());
// Espera a que la sección termine de cargar y dice si falló.
async function seccionLista(titulo) {
  await pagina.locator('h2.admin-titulo', { hasText: titulo }).waitFor();
  await pagina.locator('.admin-vacio[role="status"]').waitFor({ state: 'detached' });
  return (await pagina.locator('.admin-fallo').count()) === 0;
}
async function entrar(correo) {
  await pagina.goto(`${SITIO}/cuenta/entrar`);
  await pagina.fill('#cuenta-entrar-correo', correo);
  await pagina.fill('#cuenta-entrar-clave', CLAVE);
  await pagina.click('.cuenta-entrar');
  await enRuta('/');
}

try {
  console.log('== Entrar como Administrador y abrir el panel desde la ficha');
  await entrar(admin);
  await pagina.goto(`${SITIO}/`);
  await pagina.getByRole('button', { name: /Tu cuenta/ }).click();
  await pagina.getByRole('link', { name: 'Panel' }).click();
  await enRuta('/admin/resumen');
  ok(await pagina.locator('header.site-header').count() === 1, 'el panel va con la cabecera, como en React');
  ok(await pagina.locator('h1').innerText() === 'Panel', 'h1 "Panel"');
  ok(await pagina.title() === 'Resumen | Panel | El Tradicional', `título de la pestaña: ${await pagina.title()}`);
  ok(await pagina.locator('.admin-seccion').count() === 16, 'las 16 pestañas del Administrador');
  ok((await pagina.locator('.admin-rol').innerText()) === 'Entraste como administrador.', 'dice el rol');
  const tarjeta = pagina.locator('nav.admin-secciones[aria-label="Secciones del panel"]');
  ok(await tarjeta.isVisible(), 'la tarjeta de secciones se ve a la izquierda');
  ok(await tarjeta.evaluate((n) => getComputedStyle(n).position) === 'sticky', 'y se queda quieta al bajar (sticky)');
  ok(JSON.stringify(await pagina.locator('.admin-grupo-titulo').allInnerTexts()) === JSON.stringify(['VENTAS', 'PRODUCCIÓN E INVENTARIO', 'COMPRAS Y PAGOS', 'ADMINISTRACIÓN']),
    'los 4 grupos, en orden y en mayúscula');
  ok(await pagina.locator('.admin-seccion .admin-seccion-que').count() === 16, 'cada sección dice qué se hace ahí');
  ok(await pagina.locator('[role="tab"]').count() === 0, 'sin role="tab"');
  ok(await pagina.locator('a.admin-seccion[href="/admin/pagos"] .admin-seccion-estado').waitFor().then(() => true, () => false), 'Pagos lleva su línea de estado');
  // El nombre del enlace es su texto (nombre, qué se hace y estado), sin un aria-label que lo contradiga.
  const pedidosLink = pagina.locator('a.admin-seccion[href="/admin/pedidos"]');
  const etiquetaPedidos = (await pedidosLink.innerText()).replace(/\s+/g, ' ');
  ok(await pedidosLink.getAttribute('aria-label') === null && /^Pedidos /.test(etiquetaPedidos), `el estado se lee junto al nombre: "${etiquetaPedidos}"`);

  console.log('== Cada pestaña carga');
  for (const [id, titulo] of [['resumen', 'Cómo va el día'], ['pedidos', 'Pedidos'], ['productos', 'Productos'], ['inventario', 'Inventario'],
    ['kardex', 'Kárdex'], ['insumos', 'Insumos'], ['recetas', 'Recetas'], ['compras', 'Compras'], ['pagos', 'Pagos'], ['bodega', 'Bodega'], ['produccion', 'Producción'], ['ajustes', 'Ajustes'], ['equipo', 'Equipo'],
    ['facturas', 'Facturas'], ['nomina', 'Nómina'], ['contabilidad', 'Contabilidad']]) {
    await pagina.locator(`a.admin-seccion[href="/admin/${id}"]`).click();
    await enRuta(`/admin/${id}`);
    ok(await seccionLista(titulo), `${titulo}: cargó sin fallo`);
  }
  ok((await pagina.locator('a.admin-seccion[aria-current="page"] .admin-seccion-nombre').innerText()) === 'Contabilidad', 'la sección abierta lleva aria-current');
  ok(await pagina.locator('a.admin-seccion[aria-current="page"]').count() === 1, 'y es la única marcada');

  console.log('== Compras: proveedor, lo que vende, orden y aprobarla');
  await pagina.goto(`${SITIO}/admin/compras`);
  await seccionLista('Compras');
  const razon = `Molino Prueba ${Date.now() % 100000}`;
  await pagina.getByRole('button', { name: 'Nuevo proveedor' }).click();
  const nuevo = pagina.locator('app-nuevo-proveedor');
  await nuevo.getByLabel('Cédula', { exact: true }).fill(cedulaNueva());
  await nuevo.getByLabel('Nombre o razón social').fill(razon);
  await nuevo.getByLabel('Correo').fill('molino@ejemplo.com');
  await nuevo.getByLabel('Dirección').fill('Av. Siempre Viva 1');
  await pagina.getByRole('button', { name: 'Crear proveedor' }).click();
  const prov = pagina.locator('li.admin-material', { has: pagina.locator('h3', { hasText: razon }) });
  await prov.waitFor();
  ok(await pagina.getByRole('button', { name: 'Nuevo proveedor' }).evaluate((b) => b === document.activeElement), 'al crear, el foco vuelve a "Nuevo proveedor"');
  await prov.getByRole('button', { name: `Ver lo que vende ${razon}` }).click();
  await prov.getByLabel('Precio sin IVA').fill('1,5');
  await prov.getByRole('button', { name: 'Agregar' }).click();
  await prov.locator('.admin-vende .admin-lista li').first().waitFor();
  ok(await prov.locator('.admin-material-datos').innerText().then((t) => t.includes('Vende 1 material')), 'el proveedor ya vende un material');

  await pagina.getByRole('button', { name: 'Nueva orden' }).click();
  await pagina.locator('app-nueva-orden select').first().selectOption({ label: razon });
  await pagina.locator('app-nueva-orden fieldset input').first().fill('4');
  ok((await pagina.locator('app-nueva-orden .admin-nota').innerText()).includes('$6.00'), 'el subtotal sin IVA se calcula (4 × 1,50)');
  await pagina.getByRole('button', { name: 'Crear orden' }).click();
  // La orden nueva sale arriba de la lista de órdenes.
  const primera = pagina.locator('app-ordenes li.admin-material').first();
  await primera.locator('.admin-estado', { hasText: 'Borrador' }).waitFor();
  // El título dice "Orden de compra n.º 12"; el código (OCO0000012) va en su title.
  const codigoOrden = await primera.locator('h4').getAttribute('title');
  const nro = `n.º ${Number(codigoOrden.replace(/\D/g, ''))}`;
  ok((await primera.locator('h4').innerText()) === `Orden de compra ${nro}`, 'la orden se titula en palabras, no con su código');
  const orden = pagina.locator(`app-ordenes li.admin-material:has(h4[title="${codigoOrden}"])`);
  await orden.getByRole('button', { name: `Aprobar la orden ${nro}` }).click();
  // El foco se mueve cuando Angular termina de pintar: se espera un momento.
  await pagina.waitForTimeout(200);
  ok(await foco() === `Sí, aprobar la orden ${nro}`, 'al preguntar, el foco va al "Sí"');
  await pagina.keyboard.press('Escape');
  await pagina.waitForTimeout(100);
  ok(await foco() === `Aprobar la orden ${nro}`, 'Escape lo deja y el foco vuelve a "Aprobar"');
  await orden.getByRole('button', { name: `Aprobar la orden ${nro}` }).click();
  await pagina.getByRole('button', { name: `Sí, aprobar la orden ${nro}` }).click();
  await orden.locator('.admin-estado', { hasText: 'Emitida' }).waitFor();
  ok(true, `la orden ${codigoOrden} quedó aprobada (Emitida)`);
  const totalOrden = await orden.locator('.admin-pedido-total').innerText();

  console.log('== Bodega: recibirla');
  await pagina.locator('a.admin-seccion[href="/admin/bodega"]').click();
  await seccionLista('Bodega');
  ok(await pagina.locator('a.admin-seccion[href="/admin/compras"] .admin-seccion-estado', { hasText: /por recibir$/ }).waitFor().then(() => true, () => false),
    'con la orden aprobada, Compras dice cuántas hay por recibir');
  ok(await pagina.locator('a.admin-seccion[href="/admin/bodega"] .admin-seccion-estado', { hasText: /por recibir$/ }).waitFor().then(() => true, () => false),
    'y Bodega también');
  const recibir = pagina.getByRole('button', { name: `Confirmar la recepción de la orden ${nro}`, exact: true });
  await recibir.click();
  await recibir.waitFor({ state: 'detached' });
  ok(await pagina.locator('.admin-recibidas li', { hasText: `Orden de compra ${nro}` }).count() === 1, 'pasa a "Recibido hace poco"');
  ok(await pagina.evaluate(() => document.activeElement?.id) === 'admin-bodega-titulo', 'el foco va al título de Bodega');

  console.log('== Pagos: la orden de pago que dejó la recepción, y pagarla');
  await pagina.locator('a.admin-seccion[href="/admin/pagos"]').click();
  await seccionLista('Pagos');
  const estadoPagos = pagina.locator('a.admin-seccion[href="/admin/pagos"] .admin-seccion-estado');
  await pagina.waitForFunction(() => !/Al día/.test(document.querySelector('a.admin-seccion[href="/admin/pagos"] .admin-seccion-estado')?.textContent ?? 'Al día'));
  const antesDePagar = await estadoPagos.innerText();
  ok(/^\d+ (por vencer|por pagar|vencidas?)$/.test(antesDePagar) && await estadoPagos.getAttribute('data-tono') !== 'bien', `con la recepción, Pagos avisa: "${antesDePagar}"`);
  const op = pagina.locator('li.admin-material', { hasText: `orden de compra ${nro} ·` });
  ok(await op.locator('.admin-estado', { hasText: 'Pendiente' }).count() === 1, 'la recepción dejó su orden de pago, Pendiente');
  ok((await op.locator('.admin-pedido-total').innerText()) === totalOrden, `por el total de la orden con su IVA (${totalOrden})`);
  await op.getByRole('button', { name: /Registrar un pago de la orden de pago n\.º \d+/ }).click();
  await op.getByRole('button', { name: 'Pagar' }).click();
  await pagina.waitForTimeout(200);
  ok(await foco() === `Sí, pagar ${totalOrden}`, 'pide confirmar y el foco va al "Sí"');
  await pagina.keyboard.press('Enter');
  await op.waitFor({ state: 'detached' });
  ok(await pagina.evaluate(() => document.activeElement?.id) === 'admin-pagos-titulo', 'pagada sale de "Por pagar" y el foco va al título');
  await pagina.locator('.admin-filtro', { hasText: 'Todas' }).click();
  const pagada = pagina.locator('li.admin-material', { hasText: `orden de compra ${nro} ·` }).locator('.admin-estado', { hasText: 'Pagado' });
  ok(await pagada.waitFor().then(() => true, () => false), 'en "Todas" está Pagado');

  console.log('== Kárdex: la entrada de la compra');
  await pagina.locator('a.admin-seccion[href="/admin/kardex"]').click();
  await seccionLista('Kárdex');
  await pagina.waitForFunction((a) => document.querySelector('a.admin-seccion[href="/admin/pagos"] .admin-seccion-estado')?.textContent !== a, antesDePagar).catch(() => {});
  const despues = await estadoPagos.innerText();
  // El estado dice primero las vencidas: si ya había vencidas (de otras
  // corridas), pagar una nueva, que no vencía, no lo cambia.
  ok(despues !== antesDePagar || /vencidas?$/.test(antesDePagar), `pagada, el estado de Pagos cambia (o siguen las vencidas de antes): "${antesDePagar}" → "${despues}"`);
  await pagina.getByLabel('Tipo').selectOption('Compra');
  await pagina.getByRole('button', { name: 'Filtrar' }).click();
  // El kárdex dice el documento en palabras: OCO0000012 -> "Orden de compra n.º 12".
  const enPalabras = `Orden de compra n.º ${Number(codigoOrden.replace(/\D/g, ''))}`;
  await pagina.locator('.admin-tabla tbody tr', { hasText: enPalabras }).first().waitFor();
  ok(true, `el kárdex tiene la entrada de ${codigoOrden}, dicha "${enPalabras}"`);
  ok(!(await pagina.locator('.admin-tabla tbody').first().innerText()).match(/\bOCO\d{7}\b/), 'el kárdex no enseña códigos internos');
  const costoFila = await pagina.locator('.admin-tabla tbody tr td[data-etiqueta="Costo"]').first().innerText().catch(() => '');
  ok(!costoFila || /el kg|el litro|c\/u|por /.test(costoFila), `el costo se dice por kg, litro o unidad: "${costoFila}"`);

  console.log('== Una sección que no existe');
  await pagina.goto(`${SITIO}/admin/otra`);
  await pagina.getByRole('heading', { name: 'Esa sección no existe' }).waitFor();
  ok(pagina.url().endsWith('/admin/otra'), '/admin/otra se queda y dice que no existe');
  ok(await pagina.locator('.admin-no-existe a').count() > 0, 'y ofrece las secciones que sí hay');
  await pagina.locator('.admin-no-existe a', { hasText: 'Kárdex' }).click();
  await seccionLista('Kárdex');

  console.log('== Pedidos: mover uno y dejar la cancelación con Escape');
  await pagina.locator('a.admin-seccion[href="/admin/pedidos"]').click();
  await seccionLista('Pedidos');
  const pedido = pagina.locator('li.admin-pedido').first();
  if (await pedido.count()) {
    const numero = await pedido.locator('.admin-pedido-numero').innerText();
    const antes = await pedido.locator('.admin-estado').innerText();
    await pedido.locator('.admin-avanzar').click();
    await pagina.waitForFunction(([n, a]) => [...document.querySelectorAll('li.admin-pedido')]
      .some((li) => li.querySelector('.admin-pedido-numero')?.textContent === n && li.querySelector('.admin-estado')?.textContent !== a), [numero, antes]);
    ok(true, `el pedido ${numero} pasó de «${antes}» al siguiente`);
    await pagina.getByRole('button', { name: `Cancelar pedido ${numero}` }).click();
    await pagina.waitForTimeout(200); // que el foco llegue al "Sí"
    await pagina.keyboard.press('Escape');
    await pagina.waitForTimeout(100);
    ok(await foco() === `Cancelar pedido ${numero}`, 'Escape deja el pedido como estaba y el foco vuelve');
  } else {
    ok(false, 'no hay pedidos por atender (corre antes recorrido.mjs)');
  }

  console.log('== Productos: guardar un cambio y deshacerlo');
  await pagina.locator('a.admin-seccion[href="/admin/productos"]').click();
  await seccionLista('Productos');
  const prod = pagina.locator('li.admin-producto').first();
  const nombre = await prod.locator('strong').innerText();
  const guardar = prod.getByRole('button', { name: `Guardar ${nombre}` });
  ok(await guardar.getAttribute('aria-disabled') === 'true', 'sin cambios, Guardar está apagado');
  await prod.locator('input[type="checkbox"]').nth(1).click();
  await pagina.waitForTimeout(200); // Angular repinta en el cuadro siguiente
  ok(await guardar.getAttribute('aria-disabled') === null, 'con un cambio, se enciende');
  await guardar.click();
  await pagina.waitForFunction((b) => document.querySelector(b)?.getAttribute('aria-disabled') === 'true', `li.admin-producto:first-child .admin-guardar`);
  await prod.locator('input[type="checkbox"]').nth(1).click();
  await guardar.click();
  await pagina.waitForFunction((b) => document.querySelector(b)?.getAttribute('aria-disabled') === 'true', `li.admin-producto:first-child .admin-guardar`);
  ok(true, `${nombre}: guardado y vuelto a como estaba`);
  await prod.locator('.admin-precio-caja input').first().fill('abc');
  await guardar.click();
  ok((await prod.locator('.admin-error').innerText()).includes('El precio va entre'), 'un precio malo da el error sin ir a la API');

  console.log('== En el teléfono: el botón "Secciones" abre la misma tarjeta encima');
  await pagina.setViewportSize({ width: 390, height: 844 });
  await pagina.goto(`${SITIO}/admin/pedidos`);
  await seccionLista('Pedidos');
  const boton = pagina.locator('button.admin-secciones-boton');
  ok(!(await tarjeta.isVisible()), 'la tarjeta no flota en el teléfono');
  ok((await boton.innerText()).replace(/\s+/g, ' ').trim() === 'Secciones · Pedidos', `el botón dice la sección: "${(await boton.innerText()).trim()}"`);
  ok(await boton.getAttribute('aria-expanded') === 'false', 'cerrada: aria-expanded="false"');
  await boton.click();
  ok(await tarjeta.waitFor({ state: 'visible' }).then(() => true, () => false) && await boton.getAttribute('aria-expanded') === 'true', 'al tocarlo se abre encima');
  await pagina.waitForFunction(() => document.activeElement?.getAttribute('aria-current') === 'page').catch(() => {});
  ok(await pagina.evaluate(() => document.activeElement?.getAttribute('aria-current')) === 'page', 'el foco entra en la sección abierta');
  await pagina.keyboard.press('Escape');
  ok(await tarjeta.waitFor({ state: 'hidden' }).then(() => true, () => false), 'Escape la cierra');
  ok(await boton.evaluate((b) => b === document.activeElement), 'y el foco vuelve al botón');
  await boton.click();
  await tarjeta.waitFor();
  await pagina.mouse.click(5, 830);
  ok(await tarjeta.waitFor({ state: 'hidden' }).then(() => true, () => false), 'un toque fuera la cierra');
  await boton.click();
  await pagina.locator('a.admin-seccion[href="/admin/inventario"]').click();
  await enRuta('/admin/inventario');
  ok(await tarjeta.waitFor({ state: 'hidden' }).then(() => true, () => false) && (await boton.innerText()).includes('Inventario'), 'al elegir una sección se cierra y el botón la nombra');
  await pagina.setViewportSize({ width: 1280, height: 900 });

  console.log('== Un Empleado ve solo lo suyo');
  await pagina.getByRole('button', { name: /Tu cuenta/ }).click();
  await pagina.getByRole('button', { name: 'Cerrar sesión' }).click();
  await entrar(empleado);
  await pagina.goto(`${SITIO}/admin`);
  await pagina.locator('a.admin-seccion').first().waitFor();
  const suyas = await pagina.locator('a.admin-seccion .admin-seccion-nombre').allInnerTexts();
  ok(suyas.includes('Pedidos') && suyas.includes('Producción'), `ve Pedidos y Producción (${suyas.join(', ')})`);
  for (const n of ['Compras', 'Pagos', 'Nómina', 'Contabilidad']) ok(!suyas.includes(n), `no ve ${n}`);
  ok(!(await pagina.locator('.admin-grupo-titulo').allInnerTexts()).includes('ADMINISTRACIÓN'), 'un grupo sin secciones no muestra su título');
  await pagina.goto(`${SITIO}/admin/contabilidad`);
  await pagina.getByRole('heading', { name: 'Contabilidad no es para tu rol' }).waitFor();
  ok(pagina.url().endsWith('/admin/contabilidad'), 'abrir una sección sin permiso dice por qué, sin llevarlo a otra');

  console.log('== Una cuenta de cliente en /admin');
  await pagina.getByRole('button', { name: /Tu cuenta/ }).click();
  await pagina.getByRole('button', { name: 'Cerrar sesión' }).click();
  await entrar(cliente);
  await pagina.goto(`${SITIO}/admin`);
  await pagina.getByText('Esta cuenta no tiene acceso al panel.').waitFor();
  ok(true, 'dice que el panel no es para su cuenta');
  ok(await pagina.locator('.admin-seccion').count() === 0, 'sin pestañas');

  console.log('== Sin sesión, /admin lleva a entrar');
  await pagina.getByRole('button', { name: /Tu cuenta/ }).click();
  await pagina.getByRole('button', { name: 'Cerrar sesión' }).click();
  await pagina.goto(`${SITIO}/admin/pedidos`);
  await enRuta('/cuenta/entrar');
  ok(true, 'llega a /cuenta/entrar');
} catch (e) {
  ok(false, `el recorrido se cortó: ${e.message.split('\n')[0]}`);
  console.log(`  en ${pagina.url()}`);
  console.log(`  errores en pantalla: ${JSON.stringify(await pagina.locator('.admin-error').allInnerTexts())}`);
}

await terminar(navegador, errores);
