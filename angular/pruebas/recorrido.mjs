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
// playwright-core se toma de fuera del repo (como frontend/pruebas/arranque.mjs).
import { createRequire } from 'node:module';
import { join } from 'node:path';

const SITIO = process.env.SITIO || 'http://localhost:4200';
const API = 'http://127.0.0.1:54321/functions/v1/api';
const BUZON = 'http://127.0.0.1:54324';
const CACHE = process.env.PANADERIA_HERRAMIENTAS || join(process.env.LOCALAPPDATA || '', 'panaderia-herramientas');
const { chromium } = createRequire(join(CACHE, 'package.json'))('playwright-core');

if (![SITIO, API, BUZON].every((u) => /^http:\/\/(127\.0\.0\.1|localhost):/.test(u))) throw new Error('Solo en local.');

let fallos = 0;
const ok = (cond, que) => { console.log(`${cond ? '  ok ' : '  MAL'} ${que}`); if (!cond) fallos += 1; };
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

// El último código de 6 cifras que llegó a mailpit para ese correo.
async function codigoDe(para, habia) {
  for (let i = 0; i < 40; i++) {
    const r = await (await fetch(`${BUZON}/api/v1/search?query=${encodeURIComponent(`to:"${para}"`)}`)).json();
    const m = r.messages ?? [];
    if (m.length > habia) {
      const ultimo = m.sort((a, b) => String(b.Created).localeCompare(String(a.Created)))[0];
      const msg = await (await fetch(`${BUZON}/api/v1/message/${ultimo.ID}`)).json();
      return { codigo: String(msg.Text || msg.HTML || '').match(/\b(\d{6})\b/)?.[1], total: m.length };
    }
    await pausa(500);
  }
  return { codigo: undefined, total: habia };
}

const correo = `angular-${Date.now()}@ejemplo.com`;
const CLAVE = 'Prueba123';
const NUEVA = 'Nueva4567';

const navegador = await chromium.launch({ channel: process.env.NAVEGADOR || 'chrome', headless: true });
const pagina = await (await navegador.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
pagina.setDefaultTimeout(15000);
const errores = [];
pagina.on('pageerror', (e) => errores.push(e.message));
// El 401 de la clave mala lo pinta el navegador en la consola: es el esperado.
pagina.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('status of 401')) errores.push(m.text()); });
await pagina.route('https://api.emailjs.com/**', (r) => r.fulfill({ status: 200, body: 'OK' }));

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

  console.log('== Pagar y el comprobante');
  await pagina.getByRole('button', { name: /Confirmar el pedido ·/ }).click();
  await enRuta('/comprobante');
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
  ok(await pagina.getByRole('button', { name: 'Favorito: Pan redondo' }).first().getAttribute('aria-pressed') === 'true', 'con sesión el corazón guarda');

  console.log('== Salir y volver a entrar');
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
  await enRuta('/cuenta');
  ok(await h1() === 'Mis datos', 'entró y está en Mis datos');
  await pagina.reload();
  ok(await h1() === 'Mis datos', 'al recargar la sesión sigue (token cifrado)');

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
  await enRuta('/cuenta');
  ok(await h1() === 'Mis datos', 'con la clave nueva queda dentro');
} catch (e) {
  ok(false, `el recorrido se cortó: ${e.message.split('\n')[0]}`);
  console.log(`  en ${pagina.url()}`);
}

ok(errores.length === 0, `sin errores en la consola${errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''}`);
await navegador.close();
console.log(fallos ? `\n${fallos} fallo(s).` : '\nTodo bien.');
process.exit(fallos ? 1 : 0);
