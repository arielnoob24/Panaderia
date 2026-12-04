// B. POST /auth/login: bcrypt (costo 10), la misma respuesta para clave mala
// y correo inexistente, ACCESOS (CLA, NVE, INA, BLO) y el token propio.
import {
  API, CT_FN, adm, api, bcrypt, contenido, crearCuenta, accesos, entrar as entrarApi, http, marca, pausa, pedir,
  prueba, psql, registro, totalAccesos,
} from './comun.mjs';

const origen = (codigo) => psql(`SELECT cre_origen FROM credenciales WHERE usu_codigo = '${codigo}' AND cre_vigente`);
const comparaciones = () => (registro(CT_FN).match(/auth bcrypt \d+ ms/g) ?? []).length;

export async function correr() {
  // Cada login con cuerpo valido corre bcrypt una vez, haya cuenta o no.
  const yaHabia = comparaciones();
  let logins = 0;
  const entrar = (correo, clave) => { logins++; return entrarApi(correo, clave); };

  const CLAVE = 'F3-login-Clave1';
  const aut = await crearCuenta('baut', CLAVE, { rol: 'Administrador' });
  const r1 = await entrar(aut.correo, CLAVE);
  const t1 = r1.json?.token;
  const c1 = t1 ? await api('/cuenta', t1) : {}, a1 = t1 ? await api('/admin/pedidos', t1) : {};
  prueba('B1', 'Login con hash AUT → 200 y el token propio sirve en /cuenta y /admin/pedidos', origen(aut.codigo) === 'AUT' && r1.estado === 200 && c1.estado === 200 && a1.estado === 200,
    `origen=${origen(aut.codigo)} login=${r1.estado} cuenta=${c1.estado} admin=${a1.estado} accesos=${accesos(aut.codigo)}`);
  const p = t1 ? contenido(t1) : {};
  prueba('B2', 'Token: iss, aud, sub = uuid de Auth, usu = USU_Codigo, roles de USUARIOS_ROLES, exp = iat + 3600, HS256',
    p.iss === 'el-tradicional-api' && p.aud === 'el-tradicional' && p.sub === aut.id && p.usu === aut.codigo
    && JSON.stringify(p.roles) === '["Administrador"]' && p.exp - p.iat === 3600 && JSON.parse(Buffer.from(t1.split('.')[0], 'base64url')).alg === 'HS256',
    `usu=${p.usu} roles=${JSON.stringify(p.roles)} exp-iat=${p.exp - p.iat}`);

  const conApi = await crearCuenta('bapi', 'Otra-clave-Vieja1');
  const CLAVE_API = 'F3-clave-de-Api1';
  await http('POST', API + '/rest/v1/rpc/fn_credenciales_guardar', adm, { p_usuario: conApi.codigo, p_hash: bcrypt.hashSync(CLAVE_API, 10), p_origen: 'API' });
  await pausa(1000);
  const r3 = await entrar(conApi.correo, CLAVE_API);
  const c3 = r3.json?.token ? await api('/cuenta', r3.json.token) : {};
  prueba('B3', 'Login con hash API → 200 y el token sirve', origen(conApi.codigo) === 'API' && r3.estado === 200 && c3.estado === 200,
    `origen=${origen(conApi.codigo)} login=${r3.estado} cuenta=${c3.estado}`);

  const r4 = await entrar(`  ${aut.correo.toUpperCase()} `, CLAVE);
  prueba('B4', 'Correo en MAYÚSCULAS y con espacios → 200, la misma cuenta', r4.estado === 200 && contenido(r4.json.token).usu === aut.codigo, `login=${r4.estado}`);

  const cla = await crearCuenta('bcla', CLAVE);
  const antes = totalAccesos();
  const r5a = await entrar(cla.correo, 'Clave-mala-123');
  const trasMala = totalAccesos();
  const r5b = await entrar(`f3nadie-${marca}@prueba.ec`, 'Clave-mala-123');
  const trasNadie = totalAccesos();
  prueba('B5', 'Clave mala y correo inexistente → mismo código y mismo cuerpo, byte a byte', r5a.estado === 401 && r5a.estado === r5b.estado && r5a.texto === r5b.texto,
    `mala=${r5a.estado} inexistente=${r5b.estado} cuerpos iguales=${r5a.texto === r5b.texto}`);
  prueba('B6', 'La clave mala anota CLA; el correo inexistente no anota nada', accesos(cla.codigo) === 'CLA' && trasMala - antes === 1 && trasNadie === trasMala,
    `accesos=${accesos(cla.codigo)} filas nuevas: mala=${trasMala - antes} inexistente=${trasNadie - trasMala}`);

  const seis = await crearCuenta('bseis', 'Ab1cde'); // cuenta vieja de 6 (Supabase admite 6)
  const r7 = await entrar(seis.correo, 'Ab1cde');
  prueba('B7', 'Clave de 6 caracteres (cuenta vieja) → 200', r7.estado === 200, `login=${r7.estado}`);
  const largos = [await entrar(cla.correo, 'Ab1cd'), await entrar(cla.correo, 'A'.repeat(73)), await entrar(cla.correo, 'ñ'.repeat(37))];
  prueba('B8', 'Clave de 5, 73 y 74 bytes (37 "ñ") → la misma respuesta que la clave mala', largos.every((r) => r.estado === r5a.estado && r.texto === r5a.texto),
    `${largos.map((r) => r.estado).join(',')} accesos=${accesos(cla.codigo)}`);

  const ina = await crearCuenta('bina', CLAVE);
  psql(`UPDATE usuarios SET usu_activo = false WHERE usu_codigo = '${ina.codigo}';`);
  const r9 = await entrar(ina.correo, CLAVE), r9b = await entrar(ina.correo, 'Clave-mala-123');
  prueba('B9', 'Cuenta inactiva: clave bien → 403 e INA; clave mala → el 401 de siempre (CLA)', r9.estado === 403 && accesos(ina.codigo) === 'INA,CLA' && r9b.texto === r5a.texto,
    `bien=${r9.estado} mala=${r9b.estado} accesos=${accesos(ina.codigo)}`);

  const nve = await crearCuenta('bnve', CLAVE, { confirmada: false });
  const r10 = await entrar(nve.correo, CLAVE);
  prueba('B10', 'Correo sin verificar en Auth → 403 y NVE', r10.estado === 403 && accesos(nve.codigo) === 'NVE', `login=${r10.estado} accesos=${accesos(nve.codigo)}`);

  const blo = await crearCuenta('bblo', CLAVE);
  for (let i = 0; i < 5; i++) await entrar(blo.correo, 'Clave-mala-123');
  const r11 = await entrar(blo.correo, CLAVE), r11b = await entrar(blo.correo, 'Clave-mala-123');
  prueba('B11', '5 fallos → la clave buena da 429 y BLO; otra mala sigue siendo el 401 de siempre',
    r11.estado === 429 && accesos(blo.codigo) === 'CLA,CLA,CLA,CLA,CLA,BLO,CLA' && r11b.texto === r5a.texto,
    `buena=${r11.estado} mala=${r11b.estado} accesos=${accesos(blo.codigo)}`);

  const r12a = await pedir('POST', '/auth/login'), r12b = await pedir('POST', '/auth/login', { correo: 123, clave: ['x'] });
  prueba('B12', 'Sin cuerpo o con tipos raros → 400', r12a.estado === 400 && r12b.estado === 400, `vacío=${r12a.estado} raro=${r12b.estado}`);

  await pausa(1500);
  const medidas = comparaciones() - yaHabia;
  prueba('B13', 'bcrypt corre una vez por login, haya cuenta o no (así el tiempo no dice si existe)', medidas === logins, `logins=${logins} comparaciones=${medidas}`);
}
