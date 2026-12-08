// ---- La sesión entre pestañas y lo guardado en la cuenta, en Chrome, LOCAL ------
//   (lo mismo que recorrido.mjs para levantar la API y el sitio)
//   node pruebas/sesion.mjs
//
// Con una cuenta nueva de la base LOCAL:
// - Pestañas: entrar en una abre la otra; una pestaña nueva toma la sesión;
//   salir en una cierra las demás.
// - Otro equipo (otro contexto del navegador, sin nada guardado): al entrar
//   tiene los favoritos, la canasta y la canasta predeterminada de la cuenta.
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { SITIO, cuentaNueva, ok, pausa, terminar } from './comun.mjs';

const CACHE = process.env.PANADERIA_HERRAMIENTAS || join(process.env.LOCALAPPDATA || '', 'panaderia-herramientas');
const { chromium } = createRequire(join(CACHE, 'package.json'))('playwright-core');
const CLAVE = 'Prueba123';
const correo = await cuentaNueva('sesion', CLAVE);

const navegador = await chromium.launch({ channel: process.env.NAVEGADOR || 'chrome', headless: true });
const errores = [];
async function pestana(contexto) {
  const p = await contexto.newPage();
  p.setDefaultTimeout(15000);
  p.on('pageerror', (e) => errores.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/status of 40[01]/.test(m.text())) errores.push(m.text()); });
  return p;
}
const dentro = (p) => p.getByRole('button', { name: /^Tu cuenta, / }).waitFor().then(() => true, () => false);
const fuera = (p) => p.getByRole('button', { name: 'Cuenta: iniciar sesión o crear cuenta' }).waitFor().then(() => true, () => false);
async function entrar(p) {
  await p.goto(`${SITIO}/cuenta/entrar`);
  await p.fill('#cuenta-entrar-correo', correo);
  await p.fill('#cuenta-entrar-clave', CLAVE);
  await p.click('.cuenta-entrar');
  await p.waitForURL((u) => new URL(u).pathname === '/');
}
const lineasDe = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('eltradicional-pedido') || '{}').lineas ?? []);

try {
  const equipo1 = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
  const a = await pestana(equipo1);
  const b = await pestana(equipo1);

  console.log('== Pestañas');
  await a.goto(`${SITIO}/`);
  await b.goto(`${SITIO}/`);
  ok(await fuera(a) && await fuera(b), 'las dos empiezan fuera');
  await entrar(a);
  ok(await dentro(a), 'entra en la pestaña A');
  ok(await dentro(b), 'la pestaña B, que estaba abierta, entra sola');
  const c = await pestana(equipo1);
  await c.goto(`${SITIO}/cuenta`);
  await pausa(500);
  ok(new URL(c.url()).pathname === '/cuenta' && await c.locator('#cuenta-entrar-correo').count() === 0, `una pestaña nueva toma la sesión (abre /cuenta sin pedir entrar: ${new URL(c.url()).pathname})`);
  ok(await c.evaluate(() => Object.keys(sessionStorage).some((k) => /token/.test(k) && !/^ey/.test(sessionStorage.getItem(k) ?? ''))),
    'y la guarda cifrada en la suya (no el JWT en claro)');
  await c.close();

  console.log('== Guardar en la cuenta (desde la pestaña A)');
  await a.goto(`${SITIO}/tienda`);
  await a.getByRole('button', { name: 'Favorito: Pan redondo' }).first().click();
  await a.getByRole('button', { name: 'Añadir Pan redondo a la canasta' }).first().click();
  await a.goto(`${SITIO}/cuenta/canasta`);
  await a.locator('#fija-producto option:nth-child(2)').waitFor({ state: 'attached' });
  const fijaNombre = await a.locator('#fija-producto option:nth-child(2)').getAttribute('value');
  await a.selectOption('#fija-producto', fijaNombre);
  await a.getByRole('button', { name: 'Añadir', exact: true }).click();
  await pausa(2500); // se manda a la cuenta al rato (1,2 s)
  await a.goto(`${SITIO}/`);
  ok(await dentro(a), 'A sigue dentro');

  console.log('== Salir en una cierra todas');
  await a.goto(`${SITIO}/cuenta/favoritos`);
  await b.getByRole('button', { name: /^Tu cuenta, / }).click();
  await b.getByRole('button', { name: 'Cerrar sesión' }).click();
  ok(await fuera(b), 'sale en B');
  ok(await a.waitForURL((u) => new URL(u).pathname === '/cuenta/entrar').then(() => true, () => false),
    'y A, que estaba en Mis favoritos, sale sola y pasa a Entrar');

  console.log('== Otro equipo, sin nada guardado');
  const equipo2 = await navegador.newContext({ viewport: { width: 390, height: 844 } });
  const d = await pestana(equipo2);
  await d.goto(`${SITIO}/`);
  ok((await lineasDe(d)).length === 0, 'empieza con la canasta vacía');
  await entrar(d);
  await pausa(1500);
  const lineas = await lineasDe(d);
  ok(lineas.some((l) => /^Pan redondo/.test(l.nombre)), `al entrar trae la canasta de la cuenta (${lineas.map((l) => l.nombre).join(', ')})`);
  await d.goto(`${SITIO}/cuenta/favoritos`);
  ok(await d.getByText('Pan redondo').first().waitFor().then(() => true, () => false), 'y los favoritos');
  await d.goto(`${SITIO}/cuenta/canasta`);
  ok(await d.getByRole('button', { name: `Quitar ${fijaNombre} de la canasta predeterminada` }).waitFor().then(() => true, () => false),
    `y la canasta predeterminada (${fijaNombre})`);

  console.log('== Lo de este equipo también sube');
  await d.goto(`${SITIO}/tienda`);
  await d.getByRole('button', { name: 'Favorito: Cacho' }).first().click();
  await pausa(2500);
  const e = await pestana(await navegador.newContext());
  await entrar(e);
  await e.goto(`${SITIO}/cuenta/favoritos`);
  ok(await e.getByText('Cacho').first().waitFor().then(() => true, () => false)
    && await e.getByText('Pan redondo').first().waitFor().then(() => true, () => false), 'un tercer equipo ve los dos favoritos');
} catch (err) {
  ok(false, `se detuvo: ${err.message.split('\n')[0]}`);
}
await terminar(navegador, errores);
