// E. CORS de la API para Angular en desarrollo (http://localhost:4200) y para
// la pagina publicada (https://arielnoob24.github.io), incluido el OPTIONS
// (preflight) de las rutas /auth/*.
//
// Ojo: en local, Kong (el gateway de supabase CLI) tiene el plugin "cors" en
// /functions/v1/: responde el OPTIONS el mismo y cambia
// Access-Control-Allow-Origin por "*". Asi no se ve lo que hace la API. Por
// eso estas pruebas le hablan directo a edge-runtime (puerto 8081, dentro de
// la red de Docker) con el curl del contenedor de la base.
import { execFileSync } from 'node:child_process';
import { CT_DB, prueba } from './comun.mjs';

const RUNTIME = 'http://supabase_edge_runtime_et_pruebas_locales:8081/api';
const ANGULAR = 'http://localhost:4200';
const PAGES = 'https://arielnoob24.github.io';
const NG_NETLIFY = 'https://el-tradicional-angular.netlify.app';
const OTRO = 'https://otro.example';
const PARECIDO = 'https://el-tradicional-angular.netlify.app.otro.example';
const RUTAS_AUTH = ['/auth/login', '/auth/registro', '/auth/verificar', '/auth/clave', '/auth/recuperar', '/auth/recuperar/verificar'];

// Las cabeceras de una peticion directa a la funcion (sin Kong).
function directo(metodo, ruta, origen, cuerpo) {
  const args = ['exec', CT_DB, 'curl', '-s', '-o', '/dev/null', '-D', '-', '-X', metodo, '-H', `Origin: ${origen}`];
  if (metodo === 'OPTIONS') args.push('-H', `Access-Control-Request-Method: ${ruta === '/auth/clave' ? 'PUT' : 'POST'}`, '-H', 'Access-Control-Request-Headers: authorization, content-type');
  if (cuerpo !== undefined) args.push('-H', 'Content-Type: application/json', '--data', JSON.stringify(cuerpo));
  args.push(RUNTIME + ruta);
  const crudo = execFileSync('docker', args, { encoding: 'utf8' });
  const cab = Object.fromEntries(crudo.split(/\r?\n/).slice(1).map((l) => l.match(/^([^:]+):\s*(.*)$/)).filter(Boolean).map((m) => [m[1].toLowerCase(), m[2]]));
  return { estado: Number(crudo.match(/^HTTP\/\S+ (\d{3})/)?.[1]), cab };
}

// Un preflight bueno para "origen": 200, el mismo origen, Vary: Origin, y
// los metodos y cabeceras que usa Angular.
function preflightBueno(r, origen) {
  const metodos = (r.cab['access-control-allow-methods'] ?? '').toUpperCase();
  const cabeceras = (r.cab['access-control-allow-headers'] ?? '').toLowerCase();
  return r.estado === 200 && r.cab['access-control-allow-origin'] === origen && /\borigin\b/i.test(r.cab.vary ?? '')
    && metodos.includes('POST') && metodos.includes('PUT') && cabeceras.includes('authorization') && cabeceras.includes('content-type');
}

export async function correr() {
  for (const [id, origen] of [['E1', ANGULAR], ['E2', PAGES]]) {
    const malas = [];
    for (const ruta of [...RUTAS_AUTH, '/cuenta', '/productos']) {
      const r = directo('OPTIONS', ruta, origen);
      if (!preflightBueno(r, origen)) malas.push(`${ruta}=${r.estado} ${r.cab['access-control-allow-origin']}`);
    }
    prueba(id, `Preflight (OPTIONS) desde ${origen} en las 6 rutas /auth/*, /cuenta y /productos → 200, el mismo origen, Vary: Origin, POST/PUT y authorization/content-type`,
      malas.length === 0, malas.length ? `fallan: ${malas.join(' · ')}` : '8 de 8 rutas');
  }

  const otro = RUTAS_AUTH.map((ruta) => directo('OPTIONS', ruta, OTRO).cab['access-control-allow-origin']);
  prueba('E3', `Un origen que no está en la lista (${OTRO}) no se copia: recibe el de Pages, nunca "*"`,
    otro.every((o) => o === PAGES), `Access-Control-Allow-Origin=${[...new Set(otro)].join(',')}`);

  // Las respuestas de verdad (tambien los errores, para que Angular pueda
  // leer el mensaje) llevan el origen de quien llama.
  const casos = [
    ['POST', '/auth/login', {}, 400], ['POST', '/auth/registro', {}, 400], ['POST', '/auth/verificar', {}, 400],
    ['PUT', '/auth/clave', {}, 401], ['POST', '/auth/recuperar', { correo: 'f3e-nadie@prueba.ec' }, 202],
    ['POST', '/auth/recuperar/verificar', {}, 400],
  ];
  for (const [id, origen] of [['E4', ANGULAR], ['E5', PAGES]]) {
    const malas = [];
    for (const [metodo, ruta, cuerpo, esperado] of casos) {
      const r = directo(metodo, ruta, origen, cuerpo);
      if (r.estado !== esperado || r.cab['access-control-allow-origin'] !== origen) malas.push(`${metodo} ${ruta}=${r.estado} ${r.cab['access-control-allow-origin']}`);
    }
    prueba(id, `Respuestas de las 6 rutas /auth/* (400, 401 y 202) desde ${origen} llevan Access-Control-Allow-Origin: ${origen}`,
      malas.length === 0, malas.length ? `fallan: ${malas.join(' · ')}` : '6 de 6 rutas');
  }

  // El sitio Angular publicado en Netlify: preflight y respuestas con su
  // origen; uno que solo empieza igual no se copia.
  const malas = [];
  for (const ruta of [...RUTAS_AUTH, '/cuenta', '/productos']) {
    const r = directo('OPTIONS', ruta, NG_NETLIFY);
    if (!preflightBueno(r, NG_NETLIFY)) malas.push(`OPTIONS ${ruta}=${r.estado} ${r.cab['access-control-allow-origin']}`);
  }
  for (const [metodo, ruta, cuerpo, esperado] of casos) {
    const r = directo(metodo, ruta, NG_NETLIFY, cuerpo);
    if (r.estado !== esperado || r.cab['access-control-allow-origin'] !== NG_NETLIFY) malas.push(`${metodo} ${ruta}=${r.estado} ${r.cab['access-control-allow-origin']}`);
  }
  const parecido = directo('OPTIONS', '/auth/login', PARECIDO).cab['access-control-allow-origin'];
  prueba('E6', `Desde ${NG_NETLIFY}: preflight de las 8 rutas y respuestas de las 6 /auth/* con su origen; ${PARECIDO} recibe el de Pages`,
    malas.length === 0 && parecido === PAGES, malas.length ? `fallan: ${malas.join(' · ')}` : `14 de 14 · parecido → ${parecido}`);
}
