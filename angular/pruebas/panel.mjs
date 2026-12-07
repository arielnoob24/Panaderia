// ---- Recorrido del panel (/admin), en Chrome, contra Supabase LOCAL ---------
//   (lo mismo que recorrido.mjs para levantar la API y el sitio)
//   node pruebas/panel.mjs
//
// Crea dos cuentas en la base LOCAL: una que pasa a Administrador (con SQL en
// el contenedor de la base local, nunca en producción) y una de cliente. Con
// la del Administrador abre las 16 pestañas y recorre el flujo de compras
// (proveedor, lo que vende, orden, aprobar con su confirmación, recibir en
// bodega, la orden de pago que deja y pagarla, y su entrada en el kárdex), mueve un pedido, guarda un producto y deja una pregunta con
// Escape (el foco vuelve al botón). Con la de cliente, /admin dice que no.
import { SITIO, abrirNavegador, cuentaNueva, ok, psql, terminar } from './comun.mjs';

const CLAVE = 'Prueba123';
const admin = await cuentaNueva('panel', CLAVE);
// Administrador y ligado al primer empleado activo (una orden de compra lo pide).
psql(`UPDATE usuarios SET rol_codigo = (SELECT rol_codigo FROM roles WHERE rol_nombre = 'Administrador'),
  emp_codigo = (SELECT emp_codigo FROM empleados WHERE emp_activo ORDER BY emp_codigo LIMIT 1) WHERE usu_correo = '${admin}';`);
const cliente = await cuentaNueva('cliente', CLAVE);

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
  await enRuta('/cuenta');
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
  ok(await pagina.locator('.admin-pestana').count() === 16, 'las 16 pestañas del Administrador');
  ok((await pagina.locator('.admin-rol').innerText()) === 'Entraste como administrador.', 'dice el rol');

  console.log('== Cada pestaña carga');
  for (const [id, titulo] of [['resumen', 'Cómo va el día'], ['pedidos', 'Pedidos'], ['productos', 'Productos'], ['inventario', 'Inventario'],
    ['kardex', 'Kárdex'], ['insumos', 'Insumos'], ['recetas', 'Recetas'], ['compras', 'Compras'], ['pagos', 'Pagos'], ['bodega', 'Bodega'], ['produccion', 'Producción'], ['ajustes', 'Ajustes'], ['equipo', 'Equipo'],
    ['facturas', 'Facturas'], ['nomina', 'Nómina'], ['contabilidad', 'Contabilidad']]) {
    await pagina.locator(`a.admin-pestana[href="/admin/${id}"]`).click();
    await enRuta(`/admin/${id}`);
    ok(await seccionLista(titulo), `${titulo}: cargó sin fallo`);
  }
  ok((await pagina.locator('a.admin-pestana[aria-current="page"]').innerText()) === 'Contabilidad', 'la pestaña actual lleva aria-current');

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
  const codigoOrden = await primera.locator('h4').innerText();
  const orden = pagina.locator('app-ordenes li.admin-material', { has: pagina.locator('h4', { hasText: codigoOrden }) });
  await orden.getByRole('button', { name: `Aprobar la orden ${codigoOrden}` }).click();
  // El foco se mueve cuando Angular termina de pintar: se espera un momento.
  await pagina.waitForTimeout(200);
  ok(await foco() === `Sí, aprobar la ${codigoOrden}`, 'al preguntar, el foco va al "Sí"');
  await pagina.keyboard.press('Escape');
  await pagina.waitForTimeout(100);
  ok(await foco() === `Aprobar la orden ${codigoOrden}`, 'Escape lo deja y el foco vuelve a "Aprobar"');
  await orden.getByRole('button', { name: `Aprobar la orden ${codigoOrden}` }).click();
  await pagina.getByRole('button', { name: `Sí, aprobar la ${codigoOrden}` }).click();
  await orden.locator('.admin-estado', { hasText: 'Emitida' }).waitFor();
  ok(true, `la orden ${codigoOrden} quedó aprobada (Emitida)`);
  const totalOrden = await orden.locator('.admin-pedido-total').innerText();

  console.log('== Bodega: recibirla');
  await pagina.locator('a.admin-pestana[href="/admin/bodega"]').click();
  await seccionLista('Bodega');
  const recibir = pagina.getByRole('button', { name: new RegExp(`Confirmar la recepción de ${codigoOrden}`) });
  await recibir.click();
  await recibir.waitFor({ state: 'detached' });
  ok(await pagina.locator('.admin-recibidas li', { hasText: codigoOrden }).count() === 1, 'pasa a "Recibido hace poco"');
  ok(await pagina.evaluate(() => document.activeElement?.id) === 'admin-bodega-titulo', 'el foco va al título de Bodega');

  console.log('== Pagos: la orden de pago que dejó la recepción, y pagarla');
  await pagina.locator('a.admin-pestana[href="/admin/pagos"]').click();
  await seccionLista('Pagos');
  const op = pagina.locator('li.admin-material', { hasText: codigoOrden });
  ok(await op.locator('.admin-estado', { hasText: 'Pendiente' }).count() === 1, 'la recepción dejó su orden de pago, Pendiente');
  ok((await op.locator('.admin-pedido-total').innerText()) === totalOrden, `por el total de la orden con su IVA (${totalOrden})`);
  await op.getByRole('button', { name: /Registrar un pago de OPA/ }).click();
  await op.getByRole('button', { name: 'Pagar' }).click();
  await pagina.waitForTimeout(200);
  ok(await foco() === `Sí, pagar ${totalOrden}`, 'pide confirmar y el foco va al "Sí"');
  await pagina.keyboard.press('Enter');
  await op.waitFor({ state: 'detached' });
  ok(await pagina.evaluate(() => document.activeElement?.id) === 'admin-pagos-titulo', 'pagada sale de "Por pagar" y el foco va al título');
  await pagina.locator('.admin-filtro', { hasText: 'Todas' }).click();
  const pagada = pagina.locator('li.admin-material', { hasText: codigoOrden }).locator('.admin-estado', { hasText: 'Pagado' });
  ok(await pagada.waitFor().then(() => true, () => false), 'en "Todas" está Pagado');

  console.log('== Kárdex: la entrada de la compra');
  await pagina.locator('a.admin-pestana[href="/admin/kardex"]').click();
  await seccionLista('Kárdex');
  await pagina.getByLabel('Tipo').selectOption('Compra');
  await pagina.getByRole('button', { name: 'Filtrar' }).click();
  await pagina.locator('.admin-tabla tbody tr', { hasText: codigoOrden }).first().waitFor();
  ok(true, `el kárdex tiene la entrada de ${codigoOrden}`);

  console.log('== Pedidos: mover uno y dejar la cancelación con Escape');
  await pagina.locator('a.admin-pestana[href="/admin/pedidos"]').click();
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
  await pagina.locator('a.admin-pestana[href="/admin/productos"]').click();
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

  console.log('== Una cuenta de cliente en /admin');
  await pagina.getByRole('button', { name: /Tu cuenta/ }).click();
  await pagina.getByRole('button', { name: 'Cerrar sesión' }).click();
  await entrar(cliente);
  await pagina.goto(`${SITIO}/admin`);
  await pagina.getByText('Esta cuenta no tiene acceso al panel.').waitFor();
  ok(true, 'dice que el panel no es para su cuenta');
  ok(await pagina.locator('.admin-pestana').count() === 0, 'sin pestañas');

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
