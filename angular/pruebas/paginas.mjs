// ---- Recorrido de /nosotros y /contacto (paso 8) y del globo de ayuda (paso 9) --
// Uso: con ng serve --configuration local corriendo, node pruebas/paginas.mjs
// Firestore se contesta aquí con un aviso de mentira: la prueba no sale a la red.
// Deja capturas en la carpeta que diga CAPTURAS (si se da).
import { SITIO, abrirNavegador, ok, pausa, terminar } from './comun.mjs';

const CAPTURAS = process.env.CAPTURAS || '';
const { navegador, pagina, errores } = await abrirNavegador();
await pagina.route('https://firestore.googleapis.com/**', (r) => r.fulfill({
  status: 200,
  contentType: 'application/json',
  body: JSON.stringify([
    { document: { name: 'x/avisos/b', fields: { texto: { stringValue: 'Segundo aviso' }, orden: { integerValue: '2' }, activo: { booleanValue: true } } } },
    { document: { name: 'x/avisos/a', fields: { texto: { stringValue: 'Hoy cerramos a las 14:00' }, orden: { integerValue: '1' }, activo: { booleanValue: true } } } },
  ]),
}));

const cabeSinDesplazar = () => pagina.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1);
const sinDesborde = () => pagina.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

for (const [ancho, alto] of [[1440, 900], [1024, 768], [800, 1000], [390, 844]]) {
  await pagina.setViewportSize({ width: ancho, height: alto });
  console.log(`\n${ancho}x${alto}`);

  await pagina.goto(`${SITIO}/nosotros`);
  await pagina.getByRole('heading', { level: 1, name: /El tiempo es/ }).waitFor();
  await pausa(1500);
  ok(await pagina.title() === 'Nosotros | El Tradicional', 'nosotros: título de la pestaña');
  ok(await pagina.getByRole('listitem').filter({ hasText: 'Masa madre viva' }).count() === 1, 'nosotros: los tres principios');
  ok(await pagina.evaluate(() => document.querySelector('.nosotros-arco img')?.complete && document.querySelector('.nosotros-arco img').naturalWidth > 0), 'nosotros: la foto carga');
  ok(await sinDesborde(), 'nosotros: sin desborde a lo ancho');
  if (ancho >= 1024) ok(await cabeSinDesplazar(), 'nosotros: cabe en una pantalla');
  if (CAPTURAS) await pagina.screenshot({ path: `${CAPTURAS}/nosotros-${ancho}.png` });

  await pagina.getByRole('link', { name: 'Conoce nuestro local' }).click();
  await pagina.waitForURL('**/contacto');
  await pagina.getByRole('heading', { level: 1, name: /Visítanos/ }).waitFor();
  await pausa(1500);
  ok(await pagina.title() === 'Visítanos | El Tradicional', 'contacto: título de la pestaña');
  ok(await pagina.evaluate(() => document.activeElement?.id === 'contacto-titulo'), 'contacto: el foco va al título');
  ok(await pagina.locator('.carta-horario .is-today .dia-hoy').count() === 1, 'contacto: "hoy" en una fila');
  ok(/^(Abierto · cierra|Cerrado · )/.test((await pagina.locator('.contacto-horario > .open-label, .contacto-texto > .open-label').first().innerText()).trim()), 'contacto: la insignia de abierto');
  const avisos = await pagina.locator('.avisos-local-lista li').allInnerTexts();
  ok(avisos.join('|') === 'Hoy cerramos a las 14:00|Segundo aviso', 'contacto: avisos del local en orden');
  ok(await pagina.getByRole('link', { name: /Ver en el mapa \(abre en una pestaña nueva\)/ }).getAttribute('target') === '_blank', 'contacto: el mapa abre en otra pestaña');
  ok(await pagina.getByRole('link', { name: /WhatsApp: \+593 99 000 0000/ }).count() === 1, 'contacto: WhatsApp con su nombre');
  ok(await sinDesborde(), 'contacto: sin desborde a lo ancho');
  if (CAPTURAS) await pagina.screenshot({ path: `${CAPTURAS}/contacto-${ancho}.png` });

  // El mapa solo toma el puntero tras un clic, y lo suelta al tocar fuera.
  const marco = pagina.locator('.contacto-mapa-marco');
  await marco.scrollIntoViewIfNeeded();
  ok(!(await marco.getAttribute('class')).includes('is-activo'), 'contacto: el mapa empieza quieto');
  ok(await marco.locator('iframe').count() === 0, 'contacto: el mapa de Google no se carga hasta tocarlo');
  ok(await pagina.locator('.contacto-feriados li').count() === 3, 'contacto: dice los próximos 3 feriados');
  const caja = await marco.boundingBox();
  await pagina.mouse.click(caja.x + 20, caja.y + caja.height - 20);
  await pausa(150); // sin zone.js, la vista se pinta en la tarea siguiente
  ok((await marco.getAttribute('class')).includes('is-activo'), 'contacto: con un clic el mapa se activa');
  ok(await marco.locator('iframe').count() === 1, 'contacto: y entonces se carga');
  await pagina.mouse.move(2, 2);
  await pagina.mouse.down(); await pagina.mouse.up();
  await pausa(150);
  ok(!(await marco.getAttribute('class')).includes('is-activo'), 'contacto: al salir se suelta');
}

// El globo de ayuda (paso 9): con el ratón sale tras medio segundo quieto,
// con el teclado al momento, y Escape lo esconde (WCAG 1.4.13).
await pagina.setViewportSize({ width: 1280, height: 900 });
await pagina.goto(`${SITIO}/tienda`);
const canasta = pagina.locator('a[app-boton-canasta]');
await canasta.waitFor();
const globo = pagina.locator('#globo-ayuda');
await canasta.hover();
await pausa(200);
ok(!(await globo.isVisible()), 'globo: no sale al pasar de largo');
await pausa(600);
ok(await globo.isVisible() && (await globo.innerText()) === 'Tu canasta', 'globo: con el cursor quieto dice "Tu canasta"');
ok(await canasta.getAttribute('aria-describedby') === 'globo-ayuda', 'globo: el botón lo nombra en aria-describedby');
const caja = await globo.boundingBox();
await pagina.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 2, { steps: 4 });
await pausa(250);
ok(await globo.isVisible(), 'globo: se puede llevar el cursor encima para leerlo');
await pagina.keyboard.press('Escape');
await pausa(250);
ok(!(await globo.isVisible()), 'globo: Escape lo esconde');
await pagina.mouse.move(2, 400);
const corazon = pagina.getByRole('button', { name: /^Favorito:/ }).first();
await corazon.focus();
await pagina.keyboard.press('Shift+Tab');
await pagina.keyboard.press('Tab');
await pausa(100);
ok(await globo.isVisible() && /favoritos/.test(await globo.innerText()), 'globo: con el teclado sale al momento');

// Con "reducir movimiento" (paso 9): nada se mueve y no hay desplazamiento suave.
await pagina.emulateMedia({ reducedMotion: 'reduce' });
await pagina.goto(`${SITIO}/nosotros`);
await pagina.getByRole('heading', { level: 1, name: /El tiempo es/ }).waitFor();
await pausa(100);
ok(await pagina.evaluate(() => document.getAnimations().every((a) => a.playState !== 'running')), 'menos movimiento: ninguna animación corriendo');
ok(await pagina.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior) === 'auto', 'menos movimiento: sin desplazamiento suave');
await pagina.emulateMedia({ reducedMotion: 'no-preference' });

// Con colores forzados (contraste alto de Windows), la página actual del menú
// lleva un filete: la pastilla papel no se ve en ese modo.
await pagina.emulateMedia({ forcedColors: 'active' });
ok(await pagina.evaluate(() => getComputedStyle(document.querySelector('.main-nav .nav-indicador')).borderTopWidth) === '2px', 'colores forzados: la página actual se marca');
await pagina.emulateMedia({ forcedColors: 'none' });

// Sin Firestore (falla la red): no hay avisos y no se rompe nada.
await pagina.unroute('https://firestore.googleapis.com/**');
await pagina.route('https://firestore.googleapis.com/**', (r) => r.abort());
await pagina.goto(`${SITIO}/contacto`);
await pagina.getByRole('heading', { level: 1, name: /Visítanos/ }).waitFor();
await pausa(800);
ok(await pagina.locator('.avisos-local').count() === 0, 'contacto: sin Firestore no hay nota de avisos');
// El fallo de red abortado lo pinta Chrome en la consola: no es del sitio.
const deLaRed = (e) => /ERR_FAILED|Failed to load resource/.test(e);
await terminar(navegador, errores.filter((e) => !deLaRed(e)));
