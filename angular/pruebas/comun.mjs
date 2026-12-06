// ---- Lo común de los recorridos en Chrome (solo contra Supabase LOCAL) ------
// El navegador, el buzón de mailpit y el "ok / MAL" de cada comprobación.
// Se niega a correr si el sitio, la API o el buzón no son de esta máquina.
// playwright-core se toma de fuera del repo (como frontend/pruebas/arranque.mjs).
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';

export const SITIO = process.env.SITIO || 'http://localhost:4200';
export const API = 'http://127.0.0.1:54321/functions/v1/api';
export const BUZON = 'http://127.0.0.1:54324';
const CACHE = process.env.PANADERIA_HERRAMIENTAS || join(process.env.LOCALAPPDATA || '', 'panaderia-herramientas');
const { chromium } = createRequire(join(CACHE, 'package.json'))('playwright-core');

if (![SITIO, API, BUZON].every((u) => /^http:\/\/(127\.0\.0\.1|localhost):/.test(u))) throw new Error('Solo en local.');

let fallos = 0;
export const ok = (cond, que) => { console.log(`${cond ? '  ok ' : '  MAL'} ${que}`); if (!cond) fallos += 1; };
export const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

// El último código de 6 cifras que llegó a mailpit para ese correo.
export async function codigoDe(para, habia) {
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

// SQL en la base LOCAL (el contenedor de supabase/pruebas-locales).
export const psql = (sql) => execFileSync('docker', ['exec', '-i', 'supabase_db_et_pruebas_locales', 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qAt'],
  { input: sql, encoding: 'utf8' }).trim();

// Una cuenta nueva por la API (registro y código de mailpit), solo en local.
export async function cuentaNueva(nombre, clave) {
  const correo = `${nombre}-${Date.now()}@ejemplo.com`;
  const mandar = (ruta, cuerpo) => fetch(API + ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
  const r = await mandar('/auth/registro', { correo, clave, nombres: 'Prueba', apellidos: nombre, celular: '0991234567' });
  if (r.status !== 202) throw new Error(`registro: ${r.status}`);
  const { codigo } = await codigoDe(correo, 0);
  const v = await mandar('/auth/verificar', { correo, codigo });
  if (v.status !== 201) throw new Error(`verificar: ${v.status}`);
  return correo;
}

// Chrome sin ventana, con EmailJS cortado y los errores de consola recogidos.
export async function abrirNavegador() {
  const navegador = await chromium.launch({ channel: process.env.NAVEGADOR || 'chrome', headless: true });
  const pagina = await (await navegador.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  pagina.setDefaultTimeout(15000);
  const errores = [];
  pagina.on('pageerror', (e) => errores.push(e.message));
  // Un 401 o un 400 esperados los pinta el navegador en la consola: no cuentan.
  pagina.on('console', (m) => { if (m.type() === 'error' && !/status of 40[01]/.test(m.text())) errores.push(m.text()); });
  await pagina.route('https://api.emailjs.com/**', (r) => r.fulfill({ status: 200, body: 'OK' }));
  return { navegador, pagina, errores };
}

// Al final: los errores de consola, cerrar y el código de salida.
export async function terminar(navegador, errores) {
  ok(errores.length === 0, `sin errores en la consola${errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''}`);
  await navegador.close();
  console.log(fallos ? `\n${fallos} fallo(s).` : '\nTodo bien.');
  process.exit(fallos ? 1 : 0);
}
