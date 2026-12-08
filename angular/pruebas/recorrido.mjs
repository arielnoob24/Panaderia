// ---- Recorrido de la cuenta y el pago, en Chrome, contra Supabase LOCAL ----
// Lo que no cubren las pruebas unitarias: el sitio Angular de verdad,
// hablando con la API de verdad (la función del repo servida en Docker).
// Nunca contra producción: se niega si la API o mailpit no son de 127.0.0.1.
//
//   cd supabase/pruebas-locales && npm run levantar-funciones && npm run funciones
//   cd angular && npx ng serve --configuration local
//   node pruebas/recorrido.mjs
//
// Crea una cuenta nueva en la base local (@ejemplo.com, mailpit se queda
// con los correos) y recorre: tienda, favoritos sin sesión, "Ir a pagar",
// crear la cuenta, verificar el correo, pagar, el comprobante, Mis pedidos
// (con su resumen en SQLite), salir, entrar y recuperar la contraseña.
// EmailJS se corta: el comprobante no sale a ningún correo real.
import { SITIO, abrirNavegador, codigoDe, ok, pausa, terminar } from './comun.mjs';

const correo = `angular-${Date.now()}@ejemplo.com`;
const CLAVE = 'Prueba123';
const NUEVA = 'Nueva4567';

const { navegador, pagina, errores } = await abrirNavegador();

const h1 = () => pagina.locator('h1').first().innerText();
const enRuta = (ruta) => pagina.waitForURL((u) => new URL(u).pathname === ruta);

try {
  console.log('== Tienda y favoritos sin sesión');
  await pagina.goto(`${SITIO}/tienda`);
  await pagina.getByRole('button', { name: 'Añadir Pan redondo a la canasta' }).first().click();
  await pagina.getByRole('button', { name: 'Favorito: Pan redondo' }).first().click();
  await pagina.getByRole('alertdialog', { name: 'Inicia sesión para guardar favoritos' }).waitFor();
  ok(true, 'el corazón sin sesión pide entrar');
  await pagina.getByRole('button', { name: 'Ahora no' }).click();

  console.log('== Ir a pagar sin sesión y crear la cuenta');
  await pagina.locator('a[app-boton-canasta]').click();
  await pagina.getByRole('button', { name: /Ir a pagar/ }).click();
  await pagina.getByRole('button', { name: 'Crear una cuenta' }).click();
  await enRuta('/cuenta/crear');
  await pagina.fill('#cuenta-nombre', 'Prueba Angular');
  await pagina.fill('#cuenta-correo', correo);
  await pagina.fill('#cuenta-telefono', '0991234567');
  ok(await pagina.inputValue('#cuenta-telefono') === '991234567', 'el teléfono se queda en 9 cifras');
  await pagina.fill('#cuenta-direccion', 'Calle de prueba 1');
  await pagina.fill('#cuenta-clave', CLAVE);
  await pagina.fill('#cuenta-repite', CLAVE);
  await pagina.getByRole('button', { name: 'Crear la cuenta' }).click();
  await enRuta('/cuenta/verificar');
  ok(await h1() === 'Verificar tu correo', 'llega a verificar el correo');

  console.log('== Verificar con el código de mailpit');
  const { codigo, total } = await codigoDe(correo, 0);
  ok(!!codigo, 'llegó el código a mailpit');
  await pagina.locator('.codigo-casilla').first().click();
  await pagina.keyboard.type(codigo);
  await enRuta('/confirmar');
  ok(await h1() === 'Confirmar el pedido', 'venía de pagar: va directo a confirmar');

  console.log('== El formulario de confirmar (reactivo, con sus reglas)');
  const pagar = pagina.locator('button.canasta-pagar'); // el texto cambia con la forma de pago
  const enfocado = () => pagina.evaluate(() => document.activeElement?.id);
  // A domicilio sin dirección: el aviso y el foco en la dirección.
  // (La cuenta se creó con una dirección y confirmar la trae: se borra.)
  await pagina.getByLabel(/A domicilio/).check();
  ok(await pagina.locator('#canasta-dir').inputValue() === 'Calle de prueba 1', 'a domicilio trae la dirección de la cuenta');
  await pagina.locator('#canasta-dir').fill('');
  await pagar.click();
  await pausa(150);
  const foco1 = await enfocado();
  ok(foco1 === 'canasta-dir' && await pagina.locator('#canasta-dir-error').isVisible(), `a domicilio sin dirección: aviso y foco (${foco1})`);
  await pagina.locator('#canasta-dir').fill('  Av. 15 de Noviembre   y Tarqui  ');
  await pausa(150);
  ok(!(await pagina.locator('#canasta-dir-error').isVisible()), 'al escribir la dirección se quita el aviso');
  // La factura a otro: la cédula solo admite cifras y se comprueba.
  await pagina.getByLabel('A nombre de otra persona').check();
  await pagina.locator('#factura-ident').fill('17-1003 4064');
  await pausa(150);
  ok(await pagina.locator('#factura-ident').inputValue() === '1710034064', 'la cédula se queda en cifras');
  // Como con la tarjeta: con la factura incompleta Pagar se apaga y dice qué falta.
  ok(await pagar.isDisabled() && (await pagina.locator('#pago-falta').innerText()).includes('el nombre'),
    'sin nombre en la factura: Pagar se apaga y dice qué falta');
  await pagina.locator('#factura-nombre').fill('Comercial La Esquina');
  await pagina.locator('#factura-ident').focus();
  await pagina.locator('#factura-ident').blur();
  await pausa(150);
  ok((await pagina.locator('#factura-ident-error').innerText()).includes('no es válida'), 'la cédula mal hecha se dice al salir del campo');
  await pagina.locator('#factura-correo').fill('ana.correo.com');
  await pagina.locator('#factura-correo').blur();
  await pausa(150);
  ok((await pagina.locator('#factura-correo-error').innerText()).includes('@'), 'el correo de la factura mal escrito se dice');
  await pagina.locator('#factura-correo').fill('');
  await pagina.locator('#factura-ident').fill('1710034065');
  // La tarjeta: el número se agrupa al teclear y se valida.
  await pagina.getByLabel('Tarjeta', { exact: true }).check();
  await pagina.locator('#pago-numero').click();
  await pagina.locator('#pago-numero').pressSequentially('4242424242424241');
  await pausa(150);
  const numeroVisto = await pagina.locator('#pago-numero').inputValue();
  ok(numeroVisto === '4242 4242 4242 4241', `el número se agrupa de 4 en 4 (${numeroVisto})`);
  ok((await pagina.locator('.pago-marca').innerText()).includes('Visa'), 'la marca se ve junto al número');
  ok(await pagina.locator('#pago-numero-error').isHidden(), 'mientras se escribe no sale el error');
  await pagina.locator('#pago-numero').press('Tab');
  await pausa(150);
  ok((await pagina.locator('#pago-numero-error').innerText()).includes('El número de la tarjeta no es válido')
    && await pagina.locator('#pago-numero').getAttribute('aria-invalid') === 'true', 'al salir del campo: el error y aria-invalid');
  ok(await pagina.locator('#pago-numero').getAttribute('inputmode') === 'numeric', 'teclado numérico en el teléfono');
  ok(await pagar.isDisabled() && (await pagina.locator('#pago-falta').innerText()).startsWith('Para pagar, revisa el número'),
    'con errores el botón está apagado y se dice qué falta');
  // American Express: 15 dígitos y CVV de 4.
  await pagina.locator('#pago-numero').fill('');
  await pagina.locator('#pago-numero').pressSequentially('378282246310005');
  await pagina.locator('#pago-cvv').pressSequentially('12345');
  await pausa(150);
  ok((await pagina.locator('.pago-marca').innerText()).includes('American Express') && await pagina.locator('#pago-cvv').inputValue() === '1234',
    'American Express: se reconoce y su CVV admite 4 cifras');
  await pagina.locator('#pago-numero').fill('');
  await pagina.locator('#pago-numero').pressSequentially('4242424242424242');
  await pagina.locator('#pago-vence').pressSequentially('1230');
  await pagina.locator('#pago-cvv').fill('');
  await pagina.locator('#pago-cvv').pressSequentially('1234');
  await pagina.locator('#pago-titular').fill('Ana Prueba');
  await pausa(150);
  ok(await pagina.locator('#pago-vence').inputValue() === '12/30', 'el vencimiento sale como MM/AA');
  ok(await pagina.locator('#pago-cvv').inputValue() === '123', 'con Visa el CVV se corta en 3 cifras');
  ok(!(await pagar.isDisabled()) && await pagina.locator('#pago-falta').isHidden(), 'todo bien: el botón se enciende');

  console.log('== Pagar y el comprobante');
  // Lo que sale hacia la API y lo que se escribe en la consola, para buscar la tarjeta.
  const enviados = [];
  const consola = [];
  pagina.on('request', (r) => { if (r.method() === 'POST') enviados.push(r.postData() ?? ''); });
  pagina.on('console', (m) => consola.push(m.text()));
  await pagar.click();
  await enRuta('/comprobante');
  // El número completo y el CVV no salen: ni a la API, ni al almacenamiento, ni a la consola.
  const guardado = await pagina.evaluate(async () => {
    const todo = [JSON.stringify({ ...localStorage }), JSON.stringify({ ...sessionStorage }), document.cookie];
    const bases = await indexedDB.databases();
    for (const { name } of bases) {
      const db = await new Promise((listo) => { const r = indexedDB.open(name); r.onsuccess = () => listo(r.result); });
      for (const almacen of db.objectStoreNames) {
        todo.push(JSON.stringify(await new Promise((listo) => { const r = db.transaction(almacen).objectStore(almacen).getAll(); r.onsuccess = () => listo(r.result); })));
      }
      db.close();
    }
    return todo.join('\n');
  });
  const pedidoEnviado = enviados.find((b) => b.includes('"metodo":"tarjeta"')) ?? '';
  const sinTarjeta = (t) => !/4242\s?4242\s?4242\s?4242/.test(t) && !/"cvv"/i.test(t);
  ok(pedidoEnviado.includes('"ultimos":"4242"') && enviados.every(sinTarjeta), 'a la API va solo "ultimos": 4242 (ni el número ni el CVV)');
  ok(sinTarjeta(guardado) && guardado.includes('Visa terminada en 4242'), 'en el navegador queda solo "Visa terminada en 4242"');
  ok(consola.every(sinTarjeta), 'la consola no muestra la tarjeta');
  ok((await pagina.locator('main').innerText()).includes('Visa terminada en 4242'), 'el comprobante dice la marca y los 4 últimos');
  // Lo que se mandó va limpio: la dirección sin espacios de más.
  ok((await pagina.locator('main').innerText()).includes('Av. 15 de Noviembre y Tarqui'), 'la dirección llega limpia al comprobante');
  const numero = await pagina.locator('.recibo-numero').innerText();
  ok(/^\S+$/.test(numero), `comprobante con número ${numero}`);
  ok((await pagina.locator('.recibo-envio-estado').innerText()).includes('Comprobante enviado'), 'el correo (cortado) se da por enviado');
  await pagina.getByRole('button', { name: 'Listo, cerrar' }).click();
  await enRuta('/');

  console.log('== Mis pedidos y su resumen en SQLite');
  await pagina.getByRole('button', { name: /Tu cuenta/ }).click();
  await pagina.getByRole('link', { name: /Mis pedidos/ }).click();
  await enRuta('/cuenta/pedidos');
  await pagina.locator('.cuenta-resumen-cifras').waitFor();
  const veces = await pagina.locator('.cuenta-pedido-numero', { hasText: numero }).count();
  ok(veces === 1, `el pedido está una vez en Mis pedidos (${veces})`);
  ok((await pagina.locator('.cuenta-resumen-cifras').innerText()).includes('1'), 'el resumen (sql.js) cuenta el pedido');
  ok(await pagina.locator('.cuenta-sin-barra').count() === 1 && await pagina.locator('.site-header').count() === 0, 'Mis pedidos va sin cabecera');

  console.log('== Favoritos con sesión y la canasta predeterminada');
  await pagina.goto(`${SITIO}/tienda`);
  await pagina.getByRole('button', { name: 'Favorito: Pan redondo' }).first().click();
  await pausa(150); // sin zone.js, la vista se pinta en la tarea siguiente
  ok(await pagina.getByRole('button', { name: 'Favorito: Pan redondo' }).first().getAttribute('aria-pressed') === 'true', 'con sesión el corazón guarda');

  // La canasta predeterminada: el producto se elige en un control reactivo.
  await pagina.goto(`${SITIO}/cuenta/canasta`);
  await pagina.locator('#fija-producto option').nth(1).waitFor({ state: 'attached' });
  // Un valor puesto a mano en la página (que no está en la lista) no entra.
  await pagina.evaluate(() => { const s = document.querySelector('#fija-producto'); s.add(new Option('Pan de mentira', 'Pan de mentira')); s.value = 'Pan de mentira'; s.dispatchEvent(new Event('change')); });
  await pagina.getByRole('button', { name: 'Añadir', exact: true }).click();
  await pausa(150);
  ok(await pagina.locator('.cuenta-fija-linea', { hasText: 'Pan de mentira' }).count() === 0, 'canasta fija: un valor inventado no entra');
  const elegible = await pagina.locator('#fija-producto option').nth(1).getAttribute('value');
  await pagina.selectOption('#fija-producto', elegible);
  await pagina.getByRole('button', { name: 'Añadir', exact: true }).click();
  await pausa(150);
  ok(await pagina.locator('.cuenta-fija-linea', { hasText: elegible }).count() === 1, `canasta fija: entra ${elegible}`);
  ok(await pagina.locator('#fija-producto').inputValue() === '', 'canasta fija: la lista vuelve a "Elige un producto"');

  // La forma de pago preferida se guarda y /confirmar empieza con ella.
  await pagina.goto(`${SITIO}/cuenta/pago`);
  await pagina.getByLabel(/Tarjeta/).check();
  await pagina.getByRole('button', { name: 'Guardar los cambios' }).click();
  await pagina.getByRole('button', { name: 'Guardado ✓' }).waitFor();
  await pagina.reload();
  ok(await pagina.getByLabel(/Tarjeta/).isChecked(), 'forma de pago: queda guardada en Tarjeta');
  await pagina.getByLabel(/Efectivo/).check();
  await pausa(150);
  ok(await pagina.getByRole('button', { name: 'Guardar los cambios' }).count() === 1, 'forma de pago: al cambiar se quita el "Guardado"');

  console.log('== Salir y volver a entrar');
  await pagina.goto(`${SITIO}/`); // las páginas de la cuenta van sin cabecera
  await pagina.getByRole('button', { name: /Tu cuenta/ }).click();
  await pagina.getByRole('button', { name: 'Cerrar sesión' }).click();
  await pagina.getByRole('button', { name: 'Cuenta: iniciar sesión o crear cuenta' }).waitFor();
  ok(true, 'cerró la sesión');
  await pagina.goto(`${SITIO}/cuenta/entrar`);
  await pagina.fill('#cuenta-entrar-correo', correo);
  await pagina.fill('#cuenta-entrar-clave', 'Mala1234');
  await pagina.click('.cuenta-entrar');
  await pagina.locator('#cuenta-entrar-clave-error:not([hidden])').waitFor();
  ok(true, 'la clave mala da el error genérico');
  await pagina.fill('#cuenta-entrar-clave', CLAVE);
  await pagina.click('.cuenta-entrar');
  await enRuta('/');
  ok(await pagina.getByRole('button', { name: /Tu cuenta/ }).isVisible(), 'entrar directamente deja en la portada con la sesión, no en Mis datos');
  await pagina.goto(`${SITIO}/cuenta`);
  ok(await h1() === 'Mis datos', 'al cargar la página otra vez la sesión sigue (token cifrado)');

  console.log('== Recuperar la contraseña');
  await pagina.getByRole('button', { name: 'Cerrar sesión' }).click();
  await enRuta('/');
  await pagina.goto(`${SITIO}/cuenta/recuperar`);
  await pagina.fill('#cuenta-recuperar-correo', correo);
  await pagina.getByRole('button', { name: 'Enviarme el código' }).click();
  const r2 = await codigoDe(correo, total);
  ok(!!r2.codigo, 'llegó el código de recuperar');
  await pagina.locator('.codigo-casilla').first().click();
  await pagina.keyboard.type(r2.codigo);
  await pagina.locator('#cuenta-recuperar-clave').waitFor();
  await pagina.fill('#cuenta-recuperar-clave', NUEVA);
  await pagina.fill('#cuenta-recuperar-repite', NUEVA);
  await pagina.getByRole('button', { name: 'Cambiar la contraseña' }).click();
  await enRuta('/');
  ok(await pagina.getByRole('button', { name: /Tu cuenta/ }).isVisible(), 'con la clave nueva queda dentro, en la portada');

  console.log('== Al entrar se vuelve a la página que se pidió');
  await pagina.goto(`${SITIO}/tienda`);
  await pagina.locator('.product-card').first().waitFor();
  ok(await pagina.locator('.product-card[style*="order"]').count() === 0, 'las fichas van en el orden del documento (Tab sigue lo que se ve)');
  await pagina.getByRole('button', { name: /Tu cuenta/ }).click();
  await pagina.getByRole('button', { name: 'Cerrar sesión' }).click();
  await pagina.goto(`${SITIO}/cuenta/pedidos`);
  await enRuta('/cuenta/entrar');
  ok((await pagina.locator('.cuenta-motivo').innerText()) === 'Inicia sesión para ver tus pedidos.', 'Entrar dice por qué se pide la sesión');
  await pagina.fill('#cuenta-entrar-correo', correo);
  await pagina.fill('#cuenta-entrar-clave', NUEVA);
  await pagina.click('.cuenta-entrar');
  await enRuta('/cuenta/pedidos');
  ok(true, 'Mis pedidos sin sesión pide entrar y, al entrar, abre Mis pedidos');
  await pagina.goto(`${SITIO}/tienda`);
  await pagina.getByRole('button', { name: /Tu cuenta/ }).click();
  await pagina.getByRole('button', { name: 'Cerrar sesión' }).click();
  await pagina.getByRole('button', { name: 'Cuenta: iniciar sesión o crear cuenta' }).waitFor();
  await pagina.goto(`${SITIO}/tienda`);
  await pagina.getByRole('button', { name: 'Cuenta: iniciar sesión o crear cuenta' }).click();
  await pagina.getByRole('link', { name: 'Iniciar sesión' }).click();
  await enRuta('/cuenta/entrar');
  await pagina.fill('#cuenta-entrar-correo', correo);
  await pagina.fill('#cuenta-entrar-clave', NUEVA);
  await pagina.click('.cuenta-entrar');
  await enRuta('/tienda');
  ok(true, 'entrar desde la cabecera en la tienda vuelve a la tienda');
} catch (e) {
  ok(false, `el recorrido se cortó: ${e.message.split('\n')[0]}`);
  console.log(`  en ${pagina.url()}`);
}

await terminar(navegador, errores);
