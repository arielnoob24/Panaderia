// =====================================================================
// Pruebas de la migración 20261201120000 (USUARIOS_ROLES + CREDENCIALES) y
// de su reversa, contra Supabase LOCAL en Docker. NUNCA contra la base real:
// borra el esquema public y auth.users de la base local para empezar de cero,
// y se niega a correr si la API no es la de 127.0.0.1 o si no está el
// contenedor de esta carpeta.
//
//   cd supabase/pruebas-locales
//   npm ci
//   npm run levantar     # con Docker Desktop abierto; la primera vez descarga imágenes
//   npm run probar       # 18 pruebas; deja los volcados y resultados en salida/
//   npm run apagar
//
// Las contraseñas de abajo son de cuentas de prueba que solo existen en la
// base local. bd/BD_EL_TRADICIONAL.sql se carga desde el "Paso 2", en la base
// postgres, como está en Supabase.
// =====================================================================
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const AQUI = fileURLToPath(new URL('.', import.meta.url));
const W = fileURLToPath(new URL('../../', import.meta.url)).replace(/[\\/]$/, '');
const SALIDA = AQUI + 'salida';
mkdirSync(SALIDA, { recursive: true });
const SB = AQUI + 'node_modules/supabase/dist/supabase.js';
const CT = 'supabase_db_et_pruebas_locales';
const bcrypt = createRequire(import.meta.url)('bcryptjs');

const MIGRACION = `${W}/supabase/migrations/20261201120000_usuarios_roles_y_credenciales.sql`;
const REVERSA = `${W}/supabase/reversas/20261201120000_usuarios_roles_y_credenciales.sql`;

// ---- utilidades -------------------------------------------------------
const psql = (sql, extra = []) => execFileSync('docker',
  ['exec', '-i', CT, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qAt', '-F', '|', ...extra],
  { input: sql, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
const psqlError = (sql) => { try { psql(sql); return null; } catch (e) { return String(e.stderr || e.message); } };
const volcado = () => execFileSync('docker', ['exec', CT, 'pg_dump', '-U', 'postgres', '-d', 'postgres', '--schema-only', '--schema=public'],
  { encoding: 'utf8', maxBuffer: 64 << 20 }).replace(/^\\(un)?restrict .*$/gm, '');
const triggersAuth = () => psql(`SELECT string_agg(tgname, ',' ORDER BY tgname) FROM pg_trigger WHERE tgrelid = 'auth.users'::regclass AND NOT tgisinternal;`);

// Solo local: el contenedor de esta carpeta tiene que estar, y la API tiene
// que ser la de esta máquina. Si no, no se toca nada.
const contenedor = execFileSync('docker', ['ps', '--filter', `name=^${CT}$`, '--format', '{{.Names}}'], { encoding: 'utf8' }).trim();
if (contenedor !== CT) {
  console.error(`No está el contenedor ${CT}: corre "npm run levantar" en esta carpeta.`);
  process.exit(2);
}
const env = Object.fromEntries(execFileSync(process.execPath, [SB, 'status', '--workdir', AQUI, '-o', 'env'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  .split('\n').map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const API = env.API_URL, SERVICIO = env.SERVICE_ROLE_KEY, ANON = env.ANON_KEY;
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(API || '')) {
  console.error('La API no es la de Supabase local (http://127.0.0.1:...): no se corre nada.');
  process.exit(2);
}

async function http(metodo, ruta, clave, cuerpo, token = clave) {
  const r = await fetch(API + ruta, {
    method: metodo,
    headers: { apikey: clave, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const texto = await r.text();
  let json; try { json = JSON.parse(texto); } catch { json = texto; }
  return { estado: r.status, json };
}
const crearAuth = async (email, password) => {
  const r = await http('POST', '/auth/v1/admin/users', SERVICIO, { email, password, email_confirm: true });
  if (r.estado !== 200) throw new Error(`crear ${email}: ${r.estado} ${JSON.stringify(r.json)}`);
  return r.json.id;
};
const cambiarClaveAuth = (id, password) => http('PUT', `/auth/v1/admin/users/${id}`, SERVICIO, { password });
const rpc = (fn, args, clave = SERVICIO, token = clave) => http('POST', `/rest/v1/rpc/${fn}`, clave, args, token);
const entrarAuth = (email, password) => http('POST', '/auth/v1/token?grant_type=password', ANON, { email, password });

const resultados = [];
function prueba(n, nombre, ok, detalle = '') {
  resultados.push({ n, nombre, ok: !!ok, detalle });
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${n}. ${nombre}${detalle ? ` -- ${detalle}` : ''}`);
}

// ---- 0. base local equivalente a produccion ----------------------------
console.log('== Preparación: bd/BD_EL_TRADICIONAL.sql (HEAD de la rama) en la base local');
// Como un proyecto de Supabase: lo nuevo de postgres en public se da a los
// tres roles de la API (asi esta produccion: anon tiene ALL sobre usuarios).
psql(`DROP SCHEMA public CASCADE; CREATE SCHEMA public;
      GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
      GRANT ALL ON SCHEMA public TO postgres;
      ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
      ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
      ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;`);
psql(`DELETE FROM auth.users;`);
const bd = readFileSync(`${W}/bd/BD_EL_TRADICIONAL.sql`, 'utf8').split('\n');
const desde = bd.findIndex((l) => l.startsWith('\\connect')) + 1;
psql(bd.slice(desde).join('\n'));
console.log('   tablas en public:', psql(`SELECT count(*) FROM pg_tables WHERE schemaname='public'`));

// Cuentas como las de produccion: 1 administrador, 1 cliente, 1 sin verificar (sin fila).
const CLAVE_ADMIN = 'Admin-prueba-1', CLAVE_CLIENTE = 'Cliente-prueba-1', CLAVE_NUEVO = 'Nuevo-prueba-1';
const idAdmin = await crearAuth('admin@prueba.ec', CLAVE_ADMIN);
const idCliente = await crearAuth('cliente@prueba.ec', CLAVE_CLIENTE);
const idSinFila = await crearAuth('sinfila@prueba.ec', 'Sin-fila-prueba-1');
for (const [id, correo, n] of [[idAdmin, 'admin@prueba.ec', 'Ana'], [idCliente, 'cliente@prueba.ec', 'Carlos']]) {
  const r = await rpc('fn_usuarios_guardar', { p_auth: id, p_correo: correo, p_nombres: n, p_apellidos: 'Prueba', p_celular: '0991234567' });
  if (r.estado !== 200) throw new Error(`fn_usuarios_guardar ${correo}: ${r.estado} ${JSON.stringify(r.json)}`);
}
psql(`UPDATE usuarios SET rol_codigo = (SELECT rol_codigo FROM roles WHERE rol_nombre = 'Administrador') WHERE usu_correo = 'admin@prueba.ec';`);
// Un empleado de prueba (solo en local), para fn_admin_empleado_cuenta.
psql(`INSERT INTO empleados (can_codigo, car_codigo, emp_cedula, emp_primerapellido, emp_primernombre, emp_fechanacimiento, emp_sexo,
        emp_correo, emp_celular, emp_direccion, emp_sueldo)
      SELECT (SELECT min(can_codigo) FROM cantones), (SELECT min(car_codigo) FROM cargos), '1500000003', 'Prueba', 'Elena',
             DATE '1995-05-05', 'M', 'elena@prueba.ec', '0997654321', 'Tena', 500;`);
console.log('   usuarios:', psql(`SELECT string_agg(usu_correo || ':' || rol_codigo, ', ' ORDER BY usu_correo) FROM usuarios`));

const antes = volcado();
const triggersAntes = triggersAuth();

// ---- 1. aplicar la migracion (una transaccion, como el CLI) ------------
console.log('\n== Migración');
psql(readFileSync(MIGRACION, 'utf8'), ['-1']);
console.log('   aplicada sin errores');

// ---- 2. pruebas ---------------------------------------------------------
console.log('\n== Pruebas');
prueba(1, 'Carga inicial de USUARIOS_ROLES = rol actual de cada usuario',
  psql(`SELECT count(*) FROM usuarios u WHERE NOT EXISTS (SELECT 1 FROM usuarios_roles ur WHERE ur.usu_codigo=u.usu_codigo AND ur.rol_codigo=u.rol_codigo)`) === '0'
  && psql(`SELECT count(*) FROM usuarios_roles`) === psql(`SELECT count(*) FROM usuarios`),
  psql(`SELECT string_agg(usu_codigo || ':' || rol_codigo, ', ') FROM usuarios_roles`));

prueba(2, 'Carga inicial de CREDENCIALES: 1 vigente por usuario con fila, hash = auth.users, origen AUT; la cuenta sin fila no se copia',
  psql(`SELECT count(*) FROM credenciales c JOIN usuarios u USING (usu_codigo) JOIN auth.users a ON a.id=u.usu_codigoauth
        WHERE c.cre_vigente AND c.cre_hash = a.encrypted_password AND c.cre_origen='AUT'`) === '2'
  && psql(`SELECT count(*) FROM credenciales`) === '2',
  `vigentes=${psql(`SELECT count(*) FROM credenciales WHERE cre_vigente`)}`);

const deAdmin = await rpc('fn_credencial_de', { p_correo: '  ADMIN@prueba.ec ' });
const filaAdmin = Array.isArray(deAdmin.json) ? deAdmin.json[0] : null;
prueba(3, 'FN_CREDENCIAL_DE (service_role, correo con mayúsculas/espacios): hash bcrypt copiado verifica la contraseña real con bcryptjs, roles desde USUARIOS_ROLES',
  deAdmin.estado === 200 && filaAdmin && bcrypt.compareSync(CLAVE_ADMIN, filaAdmin.hash) && !bcrypt.compareSync('otra-clave', filaAdmin.hash)
  && JSON.stringify(filaAdmin.roles) === '["Administrador"]' && filaAdmin.activo === true && filaAdmin.codigo_auth === idAdmin,
  `estado=${deAdmin.estado} roles=${JSON.stringify(filaAdmin?.roles)} prefijo=${filaAdmin?.hash?.slice(0, 7)}`);

// Crear cuenta como el sitio React: Auth + FN_USUARIOS_GUARDAR (lo que hace POST /cuenta).
const idNuevo = await crearAuth('nuevo@prueba.ec', CLAVE_NUEVO);
const guardado = await rpc('fn_usuarios_guardar', { p_auth: idNuevo, p_correo: 'nuevo@prueba.ec', p_nombres: 'Nora', p_apellidos: 'Prueba', p_celular: '0991112233' });
prueba(4, 'Cuenta nueva como en el sitio React (FN_USUARIOS_GUARDAR): rol Cliente en USUARIOS_ROLES y hash AUT en CREDENCIALES',
  guardado.estado === 200
  && psql(`SELECT r.rol_nombre FROM usuarios_roles ur JOIN roles r USING (rol_codigo) JOIN usuarios u USING (usu_codigo) WHERE u.usu_correo='nuevo@prueba.ec'`) === 'Cliente'
  && psql(`SELECT count(*) FROM credenciales c JOIN usuarios u USING (usu_codigo) JOIN auth.users a ON a.id=u.usu_codigoauth
           WHERE u.usu_correo='nuevo@prueba.ec' AND c.cre_vigente AND c.cre_origen='AUT' AND c.cre_hash=a.encrypted_password`) === '1',
  `estado=${guardado.estado}`);

// Cambio de contrasena en Supabase Auth (Recuperar del sitio React): la vigente la sigue.
// Las horas salen del reloj de la base, no del de Windows.
const horaBase = (seg) => psql(`SELECT to_char((now() + interval '${seg} seconds') AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`);
const emitidoAntes = horaBase(-1);
await new Promise((r) => setTimeout(r, 1200));
const CLAVE_CLIENTE_2 = 'Cliente-prueba-2';
const cambio = await cambiarClaveAuth(idCliente, CLAVE_CLIENTE_2);
const deCliente = (await rpc('fn_credencial_de', { p_correo: 'cliente@prueba.ec' })).json[0];
prueba(5, 'Cambio de contraseña en GoTrue: nueva vigente (AUT) que verifica la clave nueva; la anterior queda CRE_Vigente=false',
  cambio.estado === 200
  && psql(`SELECT count(*) || '/' || count(*) FILTER (WHERE cre_vigente) FROM credenciales c JOIN usuarios u USING (usu_codigo) WHERE u.usu_correo='cliente@prueba.ec'`) === '2/1'
  && bcrypt.compareSync(CLAVE_CLIENTE_2, deCliente.hash) && !bcrypt.compareSync(CLAVE_CLIENTE, deCliente.hash),
  `filas/vigentes=${psql(`SELECT count(*) || '/' || count(*) FILTER (WHERE cre_vigente) FROM credenciales c JOIN usuarios u USING (usu_codigo) WHERE u.usu_correo='cliente@prueba.ec'`)}`);

const login = await entrarAuth('cliente@prueba.ec', CLAVE_CLIENTE_2);
prueba(6, 'El login de Supabase Auth (sitio React) sigue funcionando con la clave nueva', login.estado === 200 && !!login.json.access_token, `estado=${login.estado}`);

const cambioSinFila = await cambiarClaveAuth(idSinFila, 'Sin-fila-prueba-2');
prueba(7, 'Cambio de contraseña de una cuenta de Auth sin fila en USUARIOS: GoTrue responde bien y no crea credencial',
  cambioSinFila.estado === 200 && psql(`SELECT count(*) FROM credenciales`) === '4', `estado=${cambioSinFila.estado}`);

// Cambio de rol principal con la funcion del panel (Equipo).
const emp = psql(`SELECT emp_codigo FROM empleados WHERE emp_cedula='1500000003'`);
const darAcceso = await rpc('fn_admin_empleado_cuenta', { p_auth: idAdmin, p_empleado: emp, p_correo: 'nuevo@prueba.ec', p_rol: 'Empleado' });
const rolesNuevo = () => psql(`SELECT string_agg(r.rol_nombre, ',' ORDER BY r.rol_nombre) FROM usuarios_roles ur JOIN roles r USING (rol_codigo) JOIN usuarios u USING (usu_codigo) WHERE u.usu_correo='nuevo@prueba.ec'`);
const tras1 = rolesNuevo();
const quitar = await rpc('fn_admin_empleado_quitar_cuenta', { p_auth: idAdmin, p_empleado: emp, p_correo: 'nuevo@prueba.ec' });
const tras2 = rolesNuevo();
prueba(8, 'FN_ADMIN_EMPLEADO_CUENTA y _QUITAR_CUENTA (sin cambios) cambian ROL_Codigo y USUARIOS_ROLES lo sigue',
  darAcceso.estado === 200 && tras1 === 'Empleado' && quitar.estado === 200 && tras2 === 'Cliente',
  `dar=${darAcceso.estado}→${tras1}, quitar=${quitar.estado}→${tras2}`);

// Rol adicional y proteccion del principal.
psql(`INSERT INTO usuarios_roles (usu_codigo, rol_codigo) SELECT usu_codigo, (SELECT rol_codigo FROM roles WHERE rol_nombre='Empleado') FROM usuarios WHERE usu_correo='admin@prueba.ec'`);
const rolesAdmin = (await rpc('fn_credencial_de', { p_correo: 'admin@prueba.ec' })).json[0].roles;
const errPrincipal = psqlError(`DELETE FROM usuarios_roles WHERE (usu_codigo, rol_codigo) = (SELECT usu_codigo, rol_codigo FROM usuarios WHERE usu_correo='admin@prueba.ec')`);
const errAdicional = psqlError(`DELETE FROM usuarios_roles WHERE usu_codigo = (SELECT usu_codigo FROM usuarios WHERE usu_correo='admin@prueba.ec') AND rol_codigo = (SELECT rol_codigo FROM roles WHERE rol_nombre='Empleado')`);
prueba(9, 'Rol adicional: el JWT tendría los dos roles; quitar el adicional se puede',
  JSON.stringify(rolesAdmin) === '["Administrador","Empleado"]' && errAdicional === null, `roles=${JSON.stringify(rolesAdmin)}`);
prueba(10, 'Borrar el rol principal desde USUARIOS_ROLES da error 22023 y no borra nada',
  errPrincipal && /rol principal/.test(errPrincipal) && psql(`SELECT count(*) FROM usuarios u JOIN usuarios_roles ur ON ur.usu_codigo=u.usu_codigo AND ur.rol_codigo=u.rol_codigo WHERE u.usu_correo='admin@prueba.ec'`) === '1',
  (errPrincipal || '').split('\n')[0]);

// Privilegios: anon y authenticated no ven nada; service_role si.
const tokenCliente = login.json.access_token;
const r11a = await http('GET', '/rest/v1/credenciales?select=*', ANON);
const r11b = await http('GET', '/rest/v1/credenciales?select=*', ANON, undefined, tokenCliente);
const r11c = await http('GET', '/rest/v1/usuarios_roles?select=*', ANON, undefined, tokenCliente);
const r11d = await rpc('fn_credencial_de', { p_correo: 'admin@prueba.ec' }, ANON);
const r11e = await rpc('fn_credencial_de', { p_correo: 'admin@prueba.ec' }, ANON, tokenCliente);
const r11f = await rpc('fn_sesion_valida', { p_auth: idAdmin, p_emitido: new Date().toISOString() }, ANON, tokenCliente);
const r11g = await rpc('fn_credenciales_guardar', { p_usuario: 'USU0000001', p_hash: filaAdmin.hash, p_origen: 'API' }, ANON, tokenCliente);
const negados = [r11a, r11b, r11c, r11d, r11e, r11f, r11g].map((r) => r.estado);
const sqlAnon = psqlError(`SET ROLE anon; SELECT * FROM credenciales;`);
const sqlAuth = psqlError(`SET ROLE authenticated; SELECT * FROM usuarios_roles;`);
prueba(11, 'anon y authenticated: sin acceso a CREDENCIALES, USUARIOS_ROLES ni a las funciones nuevas (REST y SQL)',
  negados.every((e) => e === 401 || e === 403) && /permission denied/.test(sqlAnon || '') && /permission denied/.test(sqlAuth || ''),
  `REST=${negados.join(',')}; SQL anon/authenticated: ${sqlAnon ? 'denegado' : 'PERMITIDO'}/${sqlAuth ? 'denegado' : 'PERMITIDO'}`);

prueba(12, 'Ningún hash llega a AUDITORIAS; USUARIOS_ROLES sí se audita',
  psql(`SELECT count(*) FROM auditorias WHERE coalesce(aud_antes::text,'') || coalesce(aud_despues::text,'') ~ '\\$2[aby]\\$'`) === '0'
  && Number(psql(`SELECT count(*) FROM auditorias WHERE aud_tabla='USUARIOS_ROLES'`)) > 0,
  `filas de USUARIOS_ROLES en AUDITORIAS: ${psql(`SELECT count(*) FROM auditorias WHERE aud_tabla='USUARIOS_ROLES'`)}`);

const ahora = horaBase(2);
const v1 = (await rpc('fn_sesion_valida', { p_auth: idAdmin, p_emitido: ahora })).json;
const v3 = (await rpc('fn_sesion_valida', { p_auth: idCliente, p_emitido: ahora })).json;
psql(`UPDATE usuarios SET usu_activo = false WHERE usu_correo='nuevo@prueba.ec'`);
const v4 = (await rpc('fn_sesion_valida', { p_auth: idNuevo, p_emitido: ahora })).json;
const v5 = (await rpc('fn_sesion_valida', { p_auth: idSinFila, p_emitido: ahora })).json;
prueba(13, 'FN_SESION_VALIDA: activa=true; tras el cambio de clave=true; cuenta desactivada=false; sin fila=false',
  v1 === true && v3 === true && v4 === false && v5 === false, `activa=${v1} despues=${v3} desactivada=${v4} sinFila=${v5}`);

// Tolerancia de 5 s, medida contra la CRE_FechaCambio real de la vigente del
// cliente (la de su cambio de clave): vale si emitido >= fecha - 5 s.
const fechaCambio = psql(`SELECT c.cre_fechacambio FROM credenciales c JOIN usuarios u USING (usu_codigo) WHERE u.usu_correo='cliente@prueba.ec' AND c.cre_vigente`);
const emitidoA = (seg) => psql(`SELECT to_char((timestamptz '${fechaCambio}' + interval '${seg} seconds') AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`);
const tolerancia = {};
for (const seg of [0, -1, -4, -5, -5.001, -6, -10]) {
  tolerancia[seg] = (await rpc('fn_sesion_valida', { p_auth: idCliente, p_emitido: emitidoA(seg) })).json;
}
const iatEntero = (await rpc('fn_sesion_valida', { p_auth: idCliente, p_emitido: psql(`SELECT to_char(date_trunc('second', timestamptz '${fechaCambio}') AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`) })).json;
prueba(14, 'FN_SESION_VALIDA, tolerancia de 5 s: token emitido 0, 1, 4 o 5 s antes del cambio vale; 5,001, 6 o 10 s antes no; un iat en segundos enteros (truncado) del mismo instante vale',
  tolerancia[0] === true && tolerancia[-1] === true && tolerancia[-4] === true && tolerancia[-5] === true
  && tolerancia[-5.001] === false && tolerancia[-6] === false && tolerancia[-10] === false && iatEntero === true,
  Object.entries(tolerancia).sort((a, b) => Number(b[0]) - Number(a[0])).map(([s, v]) => `${s}s=${v}`).join(' ') + ` iatEntero=${iatEntero}`);

const errDoble = psqlError(`INSERT INTO credenciales (usu_codigo, cre_hash, cre_origen) SELECT usu_codigo, cre_hash, 'API' FROM credenciales WHERE cre_vigente LIMIT 1`);
const errHash = psqlError(`INSERT INTO credenciales (usu_codigo, cre_hash, cre_origen, cre_vigente) SELECT usu_codigo, 'texto-plano', 'API', false FROM usuarios LIMIT 1`);
const guardarApi = await rpc('fn_credenciales_guardar', { p_usuario: psql(`SELECT usu_codigo FROM usuarios WHERE usu_correo='admin@prueba.ec'`), p_hash: bcrypt.hashSync(CLAVE_ADMIN, 10), p_origen: 'API' });
prueba(15, 'Reglas de CREDENCIALES: no hay dos vigentes; no entra algo que no sea bcrypt; FN_CREDENCIALES_GUARDAR (API) reemplaza la vigente',
  /ux_credenciales_vigente/.test(errDoble || '') && /ck_credenciales_hash/.test(errHash || '') && guardarApi.estado === 204
  && psql(`SELECT cre_origen FROM credenciales c JOIN usuarios u USING (usu_codigo) WHERE u.usu_correo='admin@prueba.ec' AND cre_vigente`) === 'API',
  `doble=${errDoble ? 'rechazado' : 'ACEPTADO'} texto=${errHash ? 'rechazado' : 'ACEPTADO'} guardar=${guardarApi.estado}`);

// ---- 3. reversa ----------------------------------------------------------
console.log('\n== Reversa');
psql(readFileSync(REVERSA, 'utf8'));
const despues = volcado();
writeFileSync(`${SALIDA}/volcado-antes.sql`, antes); writeFileSync(`${SALIDA}/volcado-despues.sql`, despues);
prueba(16, 'La reversa deja el esquema public idéntico al de antes (pg_dump --schema-only) y los triggers de auth.users igual',
  antes === despues && triggersAuth() === triggersAntes, `iguales=${antes === despues} triggers auth: antes=[${triggersAntes}] después=[${triggersAuth()}]`);
const cambioTrasReversa = await cambiarClaveAuth(idCliente, 'Cliente-prueba-3');
const loginTrasReversa = await entrarAuth('cliente@prueba.ec', 'Cliente-prueba-3');
prueba(17, 'Tras la reversa, Supabase Auth cambia contraseñas y entra igual que antes', cambioTrasReversa.estado === 200 && loginTrasReversa.estado === 200,
  `cambio=${cambioTrasReversa.estado} login=${loginTrasReversa.estado}`);

// ---- 4. se puede volver a aplicar ---------------------------------------
psql(readFileSync(MIGRACION, 'utf8'), ['-1']);
prueba(18, 'La migración se puede volver a aplicar después de la reversa (con los datos que hay ahora)',
  psql(`SELECT count(*) FROM credenciales WHERE cre_vigente`) === psql(`SELECT count(*) FROM usuarios`),
  `usuarios=${psql(`SELECT count(*) FROM usuarios`)} vigentes=${psql(`SELECT count(*) FROM credenciales WHERE cre_vigente`)}`);

const fallas = resultados.filter((r) => !r.ok).length;
console.log(`\n== ${resultados.length - fallas} de ${resultados.length} pruebas bien`);
writeFileSync(`${SALIDA}/resultados.json`, JSON.stringify(resultados, null, 2));
process.exit(fallas ? 1 : 0);
