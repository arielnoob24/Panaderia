// =====================================================================
// Lo comun de las pruebas de la Fase 3 (/auth/* y quienLlama en
// supabase/functions/api), contra Supabase LOCAL en Docker. NUNCA contra
// produccion: al importarse comprueba que todo es de esta maquina y, si no,
// no corre nada.
//
// Necesita, en supabase/pruebas-locales:
//   npm run levantar-funciones   # con edge-runtime y mailpit
//   npm run funciones            # en otra terminal: sirve la funcion api
//   un .env con JWT_SECRET_API de prueba (ignorado por git)
// =====================================================================
import { execFileSync, spawnSync } from 'node:child_process';
import { createHmac, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export const AQUI = fileURLToPath(new URL('../', import.meta.url));
const SB = AQUI + 'node_modules/supabase/dist/supabase.js';
export const bcrypt = createRequire(import.meta.url)('bcryptjs');
export const CT_DB = 'supabase_db_et_pruebas_locales';
export const CT_AUTH = 'supabase_auth_et_pruebas_locales';
export const CT_FN = 'supabase_edge_runtime_et_pruebas_locales';
const local = (url) => /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url || '');
const parar = (texto) => { console.error(texto); process.exit(2); };

// ---- Solo local: si algo no es de esta maquina, no se toca nada ----------
const corriendo = execFileSync('docker', ['ps', '--format', '{{.Names}}'], { encoding: 'utf8' }).split('\n');
for (const ct of [CT_DB, CT_AUTH, CT_FN]) {
  if (!corriendo.includes(ct)) parar(`No está el contenedor ${ct}: corre "npm run levantar-funciones" en supabase/pruebas-locales.`);
}
const env = Object.fromEntries(execFileSync(process.execPath, [SB, 'status', '--workdir', AQUI, '-o', 'env'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  .split('\n').map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/)).filter(Boolean).map((m) => [m[1], m[2]]));
export const API = env.API_URL, SERVICIO = env.SERVICE_ROLE_KEY, ANON = env.ANON_KEY;
if (!local(API)) parar('La API no es la de Supabase local (http://127.0.0.1:...): no se corre nada.');
export const FN = API + '/functions/v1/api';
export const BUZON = (env.MAILPIT_URL || env.INBUCKET_URL || 'http://127.0.0.1:54324').replace(/\/$/, '');
if (!local(BUZON)) parar('mailpit no es el de esta máquina: no se corre nada.');
// Como en produccion, crear la cuenta pide el codigo (enable_confirmations).
const autoconfirma = execFileSync('docker', ['inspect', CT_AUTH, '--format', '{{range .Config.Env}}{{println .}}{{end}}'], { encoding: 'utf8' })
  .includes('GOTRUE_MAILER_AUTOCONFIRM=true');
if (autoconfirma) parar('Auth confirma los correos solo: reinicia con "npm run apagar" y "npm run levantar-funciones".');
if (!existsSync(AQUI + '.env')) parar('Falta supabase/pruebas-locales/.env con JWT_SECRET_API de prueba.');
// El secreto de prueba firma tokens a mano; nunca se muestra.
export const SECRETO = readFileSync(AQUI + '.env', 'utf8').match(/^JWT_SECRET_API=(.+)$/m)?.[1]?.trim();
if (!SECRETO) parar('El .env no tiene JWT_SECRET_API.');
try {
  const r = await fetch(FN + '/productos');
  if (r.status !== 200) throw new Error(String(r.status));
} catch (e) {
  parar(`La función api no responde (${e.message}): corre "npm run funciones" en otra terminal.`);
}

// ---- Utilidades ------------------------------------------------------------
export const psql = (sql) => execFileSync('docker', ['exec', '-i', CT_DB, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qAt'],
  { input: sql, encoding: 'utf8' }).trim();
export const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
export async function http(metodo, url, cabeceras = {}, cuerpo) {
  const r = await fetch(url, { method: metodo, headers: { 'Content-Type': 'application/json', ...cabeceras }, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
  const texto = await r.text();
  let json; try { json = JSON.parse(texto); } catch { json = texto; }
  return { estado: r.status, json, texto };
}
export const adm = { apikey: SERVICIO, Authorization: `Bearer ${SERVICIO}` };

// Todas las respuestas de /auth/* se guardan para buscar hashes al final.
export const respuestas = [];
export async function pedir(metodo, ruta, cuerpo, token) {
  const r = await http(metodo, FN + ruta, token ? { Authorization: `Bearer ${token}` } : {}, cuerpo);
  respuestas.push(r.texto);
  return r;
}
export const api = (ruta, token) => http('GET', FN + ruta, token ? { Authorization: `Bearer ${token}` } : {});
export const entrar = (correo, clave) => pedir('POST', '/auth/login', { correo, clave });
export const entrarSupabase = (correo, clave) => http('POST', API + '/auth/v1/token?grant_type=password', { apikey: ANON }, { email: correo, password: clave });
export const contenido = (token) => JSON.parse(Buffer.from(token.split('.')[1], 'base64url'));
export const conHash = (texto) => /\$2[aby]\$\d\d\$/.test(texto);
export const hashesEnAuditorias = () => psql(`SELECT count(*) FROM auditorias WHERE aud_antes::text ~ '\\$2[aby]\\$' OR aud_despues::text ~ '\\$2[aby]\\$'`);

// Estado de una sesion de Supabase (la del sitio React): el access en /user y el refresh.
export async function sesionSupabase(s) {
  const user = await http('GET', API + '/auth/v1/user', { apikey: ANON, Authorization: `Bearer ${s.access_token}` });
  const ref = await http('POST', API + '/auth/v1/token?grant_type=refresh_token', { apikey: ANON }, { refresh_token: s.refresh_token });
  return { user: user.estado, refresh: ref.estado };
}

// ---- Cuentas de prueba (solo en la base local) -----------------------------
export const marca = randomBytes(3).toString('hex');
export async function crearCuenta(nombre, clave, { confirmada = true, rol } = {}) {
  const correo = `f3${nombre}-${marca}@prueba.ec`;
  const c = await http('POST', API + '/auth/v1/admin/users', adm, { email: correo, password: clave, email_confirm: confirmada });
  if (c.estado !== 200) throw new Error(`crear ${correo}: ${c.estado} ${c.texto}`);
  const g = await http('POST', API + '/rest/v1/rpc/fn_usuarios_guardar', adm,
    { p_auth: c.json.id, p_correo: correo, p_nombres: 'Prueba', p_apellidos: nombre, p_celular: '0991234567' });
  if (g.estado !== 200) throw new Error(`guardar ${correo}: ${g.estado} ${g.texto}`);
  if (rol) psql(`UPDATE usuarios SET rol_codigo = (SELECT rol_codigo FROM roles WHERE rol_nombre = '${rol}') WHERE usu_correo = '${correo}';`);
  return { correo, id: c.json.id, codigo: psql(`SELECT usu_codigo FROM usuarios WHERE usu_correo = '${correo}'`) };
}
export const accesos = (codigo) => psql(`SELECT coalesce(string_agg(coalesce(acc_motivo, 'OK'), ',' ORDER BY acc_codigo), '') FROM accesos WHERE usu_codigo = '${codigo}'`);
export const totalAccesos = () => Number(psql('SELECT count(*) FROM accesos'));
// Origen de la credencial vigente y si es igual al hash de auth.users.
export const vigente = (codigo) => psql(`SELECT c.cre_origen || '|' || (c.cre_hash = a.encrypted_password) FROM credenciales c
  JOIN usuarios u USING (usu_codigo) JOIN auth.users a ON a.id = u.usu_codigoauth WHERE c.usu_codigo = '${codigo}' AND c.cre_vigente`);
export const hashVigente = (codigo) => psql(`SELECT cre_hash FROM credenciales WHERE usu_codigo = '${codigo}' AND cre_vigente`);

// ---- mailpit: el codigo de 6 cifras ----------------------------------------
export async function correos(para) {
  const r = await http('GET', `${BUZON}/api/v1/search?query=${encodeURIComponent(`to:"${para}"`)}`);
  return r.json?.messages ?? [];
}
// Espera un correo nuevo (mas de "habia") y devuelve su codigo.
export async function codigoDe(para, habia = 0) {
  for (let i = 0; i < 20; i++) {
    const m = await correos(para);
    if (m.length > habia) {
      const ultimo = m.sort((a, b) => String(b.Created).localeCompare(String(a.Created)))[0];
      const msg = (await http('GET', `${BUZON}/api/v1/message/${ultimo.ID}`)).json;
      return { codigo: String(msg.Text || msg.HTML || '').match(/\b(\d{6})\b/)?.[1], asunto: msg.Subject, total: m.length };
    }
    await pausa(500);
  }
  return { codigo: undefined, total: habia };
}

// ---- Registros de los contenedores (escriben en stderr) ---------------------
export function registro(contenedor) {
  const s = spawnSync('docker', ['logs', contenedor], { encoding: 'utf8', maxBuffer: 256 << 20 });
  return s.stdout + s.stderr;
}
// Cuantas veces la API consulto a Supabase Auth: getUser (/user) y getUserById (/admin/users/<id>).
export function consultasAuth() {
  const lineas = registro(CT_AUTH).split('\n').filter((l) => l.includes('"request completed"') && l.includes('"method":"GET"'));
  return {
    user: lineas.filter((l) => /"path":"\/user"/.test(l)).length,
    admin: lineas.filter((l) => /"path":"\/admin\/users\//.test(l)).length,
  };
}
// Lo que hace fn() y cuantas consultas a Auth hubo mientras (antes/despues, sin depender del reloj).
export async function llamadasAuth(fn) {
  await pausa(1500);
  const antes = consultasAuth();
  const r = await fn();
  await pausa(1500);
  const despues = consultasAuth();
  return { r, user: despues.user - antes.user, admin: despues.admin - antes.admin };
}

// ---- Tokens hechos a mano ---------------------------------------------------
export const b64 = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');
export function firmarHS(payload, secreto = SECRETO, header = { alg: 'HS256', typ: 'JWT' }) {
  const datos = `${b64(header)}.${b64(payload)}`;
  return `${datos}.${createHmac('sha256', secreto).update(datos).digest('base64url')}`;
}
const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
export function firmarRS(payload) {
  const datos = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64(payload)}`;
  return `${datos}.${sign('sha256', Buffer.from(datos), privateKey).toString('base64url')}`;
}
export const ahora = () => Math.floor(Date.now() / 1000);
export const propio = (sub, extra = {}) => ({ iss: 'el-tradicional-api', aud: 'el-tradicional', sub, iat: ahora(), exp: ahora() + 3600, ...extra });
export { randomBytes };

// ---- Resultados ---------------------------------------------------------------
export const resultados = [];
export function prueba(id, nombre, ok, detalle = '') {
  resultados.push({ id, nombre, ok: !!ok, detalle });
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${id}. ${nombre}${detalle ? ` -- ${detalle}` : ''}`);
}
