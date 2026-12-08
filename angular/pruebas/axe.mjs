// ---- axe-core por todas las páginas del sitio Angular (paso 9) --------------------
// La parte automática de la revisión WCAG (2.0, 2.1 y 2.2, niveles A y AA):
// como .claude/herramientas/axe.mjs del sitio React, pero contra el sitio
// Angular con la API LOCAL (ng serve --configuration local y Supabase local).
// Recorre cada página a 1280 y a 390 px: las de la tienda, la canasta abierta,
// cada paso de la cuenta (vacío y con errores), confirmar (a domicilio, con
// tarjeta y factura, con errores), el comprobante, el panel (como
// Administrador, en la base local) y la 404.
//   node pruebas/axe.mjs
// axe mide lo que se puede medir (contraste, nombres, roles...): cerca del
// 40% de WCAG. El resto lo revisa una persona.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SITIO, abrirNavegador, cuentaNueva, ok, pausa, psql, terminar } from './comun.mjs';

const CACHE = process.env.PANADERIA_HERRAMIENTAS || join(process.env.LOCALAPPDATA || '', 'panaderia-herramientas');
const AXE = readFileSync(join(createRequire(join(CACHE, 'package.json')).resolve('axe-core'), '..', 'axe.min.js'), 'utf8');

const CLAVE = 'Prueba123';
const cliente = await cuentaNueva('axe', CLAVE);
const admin = await cuentaNueva('axe-admin', CLAVE);
psql(`UPDATE usuarios SET rol_codigo = (SELECT rol_codigo FROM roles WHERE rol_nombre = 'Administrador') WHERE usu_correo = '${admin}';`);

const { navegador, pagina, errores } = await abrirNavegador();
// Firestore se contesta aquí con un aviso: la nota de avisos también se mide.
await pagina.route('https://firestore.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json',
  body: JSON.stringify([{ document: { name: 'x/avisos/a', fields: { texto: { stringValue: 'Hoy cerramos a las 14:00' }, orden: { integerValue: '1' } } } }]) }));
// El mapa de Google se mide aparte (no es nuestro): aquí, un marco vacío.
await pagina.route('https://maps.google.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Mapa</title>' }));

const hallazgos = new Map();
async function medir(estado) {
  // Que acaben las entradas animadas: a media entrada el contraste sale bajo.
  await pausa(300);
  await pagina.evaluate(() => Promise.race([
    Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))),
    new Promise((r) => setTimeout(r, 4000)),
  ]));
  await pagina.evaluate(AXE);
  const r = await pagina.evaluate(() => globalThis.axe.run(document, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] },
  }));
  for (const v of r.violations) {
    const clave = `${v.id}: ${v.help}`;
    if (!hallazgos.has(clave)) hallazgos.set(clave, []);
    hallazgos.get(clave).push(`${estado} (${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')})`);
  }
  console.log(`  ${r.violations.length ? 'MAL' : 'ok '} ${estado}${r.violations.length ? ': ' + r.violations.map((v) => v.id).join(', ') : ''}`);
}
const ir = async (ruta, h1) => {
  await pagina.goto(SITIO + ruta);
  if (h1) await pagina.getByRole('heading', { level: 1, name: h1 }).waitFor();
};
async function entrar(correo) {
  await ir('/cuenta/entrar');
  await pagina.fill('#cuenta-entrar-correo', correo);
  await pagina.fill('#cuenta-entrar-clave', CLAVE);
  await pagina.click('.cuenta-entrar');
  // Entrar directamente deja en la portada, ya con la sesión.
  await pagina.waitForURL((u) => new URL(u).pathname === '/');
}
// Sin sesión ni canasta: se borra lo guardado en este navegador.
async function salir() {
  if (!pagina.url().startsWith(SITIO)) await pagina.goto(SITIO);
  await pagina.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
}

for (const [ancho, alto] of [[1280, 900], [390, 844]]) {
  console.log(`\n${ancho} px`);
  await pagina.setViewportSize({ width: ancho, height: alto });
  await salir();

  await ir('/', /El sabor/); await medir('inicio');
  await ir('/nosotros', /El tiempo es/); await medir('nosotros');
  await ir('/contacto', /Visítanos/); await medir('contacto');
  await ir('/tienda'); await pagina.locator('.product-card:not([hidden])').first().waitFor(); await medir('tienda');
  await ir('/tienda/dulces'); await pagina.locator('.product-card:not([hidden])').first().waitFor(); await medir('tienda/dulces');
  await pagina.getByRole('button', { name: /^Añadir .* a la canasta$/ }).first().click();
  await pausa(300);
  const ahoraNo = pagina.getByRole('button', { name: 'Ahora no' });
  if (await ahoraNo.isVisible()) await ahoraNo.click();
  await pagina.locator('a[app-boton-canasta]').click();
  await pagina.getByRole('button', { name: /Ir a pagar/ }).waitFor();
  await medir('canasta abierta');
  await pagina.keyboard.press('Escape');

  await ir('/cuenta/entrar', /Iniciar sesión|Entrar/);
  await pagina.click('.cuenta-entrar');
  await medir('entrar con errores');
  await ir('/cuenta/crear');
  await pagina.getByRole('button', { name: 'Crear la cuenta' }).click();
  await medir('crear con errores');
  await ir('/cuenta/recuperar'); await pausa(300); await medir('recuperar');
  await ir('/no-existe'); await medir('404');

  await entrar(cliente);
  await medir('mis datos');
  await ir('/cuenta/pedidos'); await pausa(800); await medir('mis pedidos');
  await ir('/cuenta/favoritos'); await pausa(500); await medir('favoritos');
  await ir('/cuenta/canasta'); await pausa(500); await medir('canasta predeterminada');
  await ir('/cuenta/pago'); await medir('forma de pago');
  await ir('/admin'); await pausa(500); await medir('admin con cuenta de cliente');

  await ir('/confirmar', 'Confirmar el pedido');
  await medir('confirmar (retiro, efectivo)');
  await pagina.getByLabel(/A domicilio/).check();
  await pagina.locator('#canasta-dir').fill('');
  await pagina.locator('button.canasta-pagar').click();
  await pagina.locator('#canasta-dir').fill('Av. 15 de Noviembre');
  // La factura incompleta apaga Pagar: sus errores salen al dejar cada campo.
  await pagina.getByLabel('A nombre de otra persona').check();
  for (const id of ['#factura-nombre', '#factura-ident']) { await pagina.locator(id).focus(); await pagina.locator(id).blur(); }
  await pagina.locator('#factura-correo').fill('ana.correo.com');
  await pagina.locator('#factura-correo').blur();
  // Con tarjeta y errores el botón se apaga: se elige después de los clics.
  await pagina.getByLabel('Tarjeta', { exact: true }).check();
  await pagina.locator('#pago-numero').fill('4242');
  await pagina.locator('#pago-numero').blur();
  await medir('confirmar (domicilio, tarjeta y factura con errores)');
  await pagina.getByLabel('Consumidor final (sin cédula)').check();
  await pagina.getByLabel('Efectivo').check();
  await pagina.locator('button.canasta-pagar').click();
  await pagina.waitForURL((u) => new URL(u).pathname === '/comprobante');
  await pagina.locator('.recibo-numero').waitFor();
  await medir('comprobante');
  await pagina.getByRole('button', { name: 'Listo, cerrar' }).click();
  await salir();

  await entrar(admin);
  for (const seccion of ['', 'pedidos', 'productos', 'inventario', 'kardex', 'insumos', 'recetas', 'compras', 'pagos', 'bodega', 'produccion', 'ajustes', 'equipo', 'facturas', 'nomina', 'contabilidad']) {
    await ir(`/admin${seccion ? '/' + seccion : ''}`);
    await pagina.locator('h2.admin-titulo').first().waitFor();
    await pagina.locator('.admin-vacio[role="status"]').waitFor({ state: 'detached' }).catch(() => {});
    await medir(`panel ${seccion || 'resumen'}`);
  }
  // En el teléfono, la tarjeta de secciones abierta encima.
  if (ancho < 768) {
    await pagina.locator('button.admin-secciones-boton').click();
    await pagina.locator('nav.admin-secciones.is-abierta').waitFor();
    await medir('panel con la tarjeta de secciones abierta');
    await pagina.keyboard.press('Escape');
  }
  await salir();
}

console.log('\nHallazgos:');
for (const [regla, donde] of hallazgos) console.log(`- ${regla}\n    ${donde.slice(0, 6).join('\n    ')}${donde.length > 6 ? `\n    (y ${donde.length - 6} más)` : ''}`);
ok(hallazgos.size === 0, `axe sin hallazgos (${hallazgos.size} reglas con fallos)`);
await terminar(navegador, errores);
