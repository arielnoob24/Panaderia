// D. PUT /auth/clave, POST /auth/recuperar y /auth/recuperar/verificar.
// Orden de 10.4: primero Supabase (updateUserById) y despues nuestro hash
// (FN_CREDENCIALES_GUARDAR, 'API'); si el nuestro falla, la vigente queda
// AUT con la clave nueva. Recuperar responde siempre 202 con el mismo texto.
import {
  API, CT_FN, adm, api, bcrypt, codigoDe, correos, crearCuenta, accesos, entrar, entrarSupabase,
  hashVigente, http, marca, pausa, pedir, prueba, psql, registro, sesionSupabase, vigente,
} from './comun.mjs';

const MISMA = 'La contraseña nueva tiene que ser distinta de la anterior.';
const CODIGO_MAL = 'Ese código no es el que enviamos o ya caducó. Míralo otra vez o pide otro.';

export async function correr() {
  const V1 = 'F3-clave-Vieja1', V2 = 'F3-clave-Nueva2', V3 = 'F3-clave-Otra3';
  const yaHabia = registro(CT_FN).length;

  // ---- PUT /auth/clave ----
  const a = await crearCuenta('dcambio', V1);
  const viejo = (await entrar(a.correo, V1)).json.token;
  const sb1 = (await entrarSupabase(a.correo, V1)).json;
  const sbAntes = await sesionSupabase(sb1);
  // FN_SESION_VALIDA tolera 5 s: el cambio va mas de 5 s despues del login,
  // o el token viejo seguiria valiendo y la prueba daria un falso resultado.
  await pausa(6000);
  const c1 = await pedir('PUT', '/auth/clave', { claveActual: V1, claveNueva: V2 }, viejo);
  const nuevo = c1.json?.token;
  const cv = await api('/cuenta', viejo), cn = nuevo ? await api('/cuenta', nuevo) : {};
  prueba('D1', 'PUT /auth/clave (6 s después del login) → 200; token viejo 401, nuevo 200', c1.estado === 200 && cv.estado === 401 && cn.estado === 200,
    `cambio=${c1.estado} viejo=${cv.estado} nuevo=${cn.estado}`);
  const h = hashVigente(a.codigo);
  prueba('D2', 'Vigente: API, un hash bcrypt de costo 10 que verifica la clave nueva', vigente(a.codigo).startsWith('API|') && bcrypt.compareSync(V2, h) && bcrypt.getRounds(h) === 10,
    `vigente=${vigente(a.codigo)} costo=${bcrypt.getRounds(h)}`);
  const ln = await entrar(a.correo, V2), lv = await entrar(a.correo, V1);
  const sn = await entrarSupabase(a.correo, V2), sv = await entrarSupabase(a.correo, V1);
  prueba('D3', '/auth/login y login de Supabase: la clave nueva entra, la vieja no', ln.estado === 200 && lv.estado === 401 && sn.estado === 200 && sv.estado === 400,
    `api nueva=${ln.estado} vieja=${lv.estado} · supabase nueva=${sn.estado} vieja=${sv.estado}`);
  const sbDespues = await sesionSupabase(sb1), sbApi = await api('/cuenta', sb1.access_token);
  prueba('D4', 'La sesión de Supabase abierta antes (sitio React) queda cerrada', sbAntes.user === 200 && sbDespues.user === 403 && sbDespues.refresh === 400 && sbApi.estado === 401,
    `antes=${sbAntes.user} después: /user=${sbDespues.user} refresh=${sbDespues.refresh} API /cuenta=${sbApi.estado}`);

  const t2 = (await entrar(a.correo, V2)).json.token;
  const accAntes = accesos(a.codigo);
  const v = {
    mala: await pedir('PUT', '/auth/clave', { claveActual: 'Otra-mala-9', claveNueva: V3 }, t2),
    igual: await pedir('PUT', '/auth/clave', { claveActual: V2, claveNueva: V2 }, t2),
    sinMayuscula: await pedir('PUT', '/auth/clave', { claveActual: V2, claveNueva: 'sinmayuscula1' }, t2),
    siete: await pedir('PUT', '/auth/clave', { claveActual: V2, claveNueva: 'Abcde1x' }, t2),
    setentaYTres: await pedir('PUT', '/auth/clave', { claveActual: V2, claveNueva: 'Aa1' + 'x'.repeat(70) }, t2),
    supabase: await pedir('PUT', '/auth/clave', { claveActual: V2, claveNueva: V3 }, sn.json.access_token),
    sinToken: await pedir('PUT', '/auth/clave', { claveActual: V2, claveNueva: V3 }),
  };
  const accDespues = accesos(a.codigo), sigue = await entrar(a.correo, V2);
  prueba('D5', 'Clave actual mala → 400 y anota CLA', v.mala.estado === 400 && v.mala.json?.error === 'La contraseña actual no es correcta.' && accDespues === `${accAntes},CLA`,
    `estado=${v.mala.estado} accesos nuevos=${accDespues.slice(accAntes.length + 1)}`);
  prueba('D6', 'Nueva igual a la actual, sin mayúscula, de 7 o de 73 bytes → 400', v.igual.json?.error === MISMA && ['igual', 'sinMayuscula', 'siete', 'setentaYTres'].every((k) => v[k].estado === 400),
    `igual=${v.igual.estado} sinMayúscula=${v.sinMayuscula.estado} 7=${v.siete.estado} 73=${v.setentaYTres.estado}`);
  prueba('D7', 'Con token de Supabase o sin token → 401; la clave no cambió', v.supabase.estado === 401 && v.sinToken.estado === 401 && sigue.estado === 200,
    `supabase=${v.supabase.estado} sin=${v.sinToken.estado} login con la actual=${sigue.estado}`);

  // ---- Si falla nuestra escritura: sin EXECUTE para service_role (solo en local) ----
  const b = await crearCuenta('dfalla', V1);
  const tb = (await entrar(b.correo, V1)).json.token;
  let r8, sinPermiso;
  psql('REVOKE EXECUTE ON FUNCTION fn_credenciales_guardar(CHAR, TEXT, CHAR) FROM service_role;');
  try {
    sinPermiso = await http('POST', API + '/rest/v1/rpc/fn_credenciales_guardar', adm, { p_usuario: b.codigo, p_hash: bcrypt.hashSync('x', 4), p_origen: 'API' });
    r8 = await pedir('PUT', '/auth/clave', { claveActual: V1, claveNueva: V2 }, tb);
  } finally {
    psql('GRANT EXECUTE ON FUNCTION fn_credenciales_guardar(CHAR, TEXT, CHAR) TO service_role;');
  }
  const devuelto = psql(`SELECT has_function_privilege('service_role', 'fn_credenciales_guardar(char, text, char)', 'EXECUTE')`);
  const lbn = await entrar(b.correo, V2), lbv = await entrar(b.correo, V1);
  const cb = r8.json?.token ? await api('/cuenta', r8.json.token) : {};
  await pausa(1000);
  const aviso = registro(CT_FN).slice(yaHabia).includes('la credencial API no se guardo');
  prueba('D8', 'Falla FN_CREDENCIALES_GUARDAR: 200 igual; vigente AUT con la clave nueva; entra con la nueva y no con la vieja; el token sirve',
    sinPermiso.estado >= 400 && r8.estado === 200 && vigente(b.codigo) === 'AUT|true' && bcrypt.compareSync(V2, hashVigente(b.codigo))
    && lbn.estado === 200 && lbv.estado === 401 && cb.estado === 200 && aviso,
    `rpc sin permiso=${sinPermiso.estado} cambio=${r8.estado} vigente=${vigente(b.codigo)} nueva=${lbn.estado} vieja=${lbv.estado} token=${cb.estado} aviso=${aviso}`);
  prueba('D9', 'El permiso de service_role quedó devuelto', devuelto === 't', `EXECUTE=${devuelto}`);

  // ---- POST /auth/recuperar ----
  const c = await crearCuenta('drecup', V1);
  const nadie = `f3dnadie-${marca}@prueba.ec`;
  const p1 = await pedir('POST', '/auth/recuperar', { correo: c.correo.toUpperCase() });
  const p2 = await pedir('POST', '/auth/recuperar', { correo: nadie });
  const cod1 = await codigoDe(c.correo);
  await pausa(1500);
  const aNadie = (await correos(nadie)).length;
  prueba('D10', '/auth/recuperar: correo que existe y que no → 202 y el mismo cuerpo; solo el primero recibe el código',
    p1.estado === 202 && p2.estado === 202 && p1.texto === p2.texto && /^\d{6}$/.test(cod1.codigo || '') && aNadie === 0,
    `existe=${p1.estado} no=${p2.estado} iguales=${p1.texto === p2.texto} asunto="${cod1.asunto}" correos al que no existe=${aNadie}`);

  const lc = (await entrar(c.correo, V1)).json.token;
  const sbc = (await entrarSupabase(c.correo, V1)).json;
  await pausa(6000);
  const m1 = await pedir('POST', '/auth/recuperar/verificar', { correo: c.correo, codigo: cod1.codigo === '000000' ? '111111' : '000000', claveNueva: V2 });
  prueba('D11', 'Recuperar con código malo → 400 con el texto del sitio', m1.estado === 400 && m1.json?.error === CODIGO_MAL, `estado=${m1.estado}`);
  const m2 = await pedir('POST', '/auth/recuperar/verificar', { correo: c.correo, codigo: cod1.codigo, claveNueva: V2 });
  const cvc = await api('/cuenta', lc), cnc = m2.json?.token ? await api('/cuenta', m2.json.token) : {};
  const sbc2 = await sesionSupabase(sbc);
  const lcn = await entrar(c.correo, V2), lcv = await entrar(c.correo, V1);
  prueba('D12', 'Código bueno → 200; vigente API; el token viejo 401, el nuevo 200; la sesión de Supabase se cierra',
    m2.estado === 200 && vigente(c.codigo).startsWith('API|') && cvc.estado === 401 && cnc.estado === 200 && sbc2.user === 403 && sbc2.refresh === 400
    && lcn.estado === 200 && lcv.estado === 401,
    `verificar=${m2.estado} viejo=${cvc.estado} nuevo=${cnc.estado} supabase /user=${sbc2.user} refresh=${sbc2.refresh} login nueva=${lcn.estado} vieja=${lcv.estado}`);

  await pausa(1500);
  await pedir('POST', '/auth/recuperar', { correo: c.correo });
  const cod2 = await codigoDe(c.correo, cod1.total);
  const m3 = await pedir('POST', '/auth/recuperar/verificar', { correo: c.correo, codigo: cod2.codigo, claveNueva: 'debil' });
  const m4 = await pedir('POST', '/auth/recuperar/verificar', { correo: c.correo, codigo: cod2.codigo, claveNueva: V2 });
  const sigueC = await entrar(c.correo, V2);
  prueba('D13', 'Clave nueva débil → 400 sin gastar el código; el mismo código con la clave actual → 400 "distinta"; la clave no cambia',
    m3.estado === 400 && m4.estado === 400 && m4.json?.error === MISMA && sigueC.estado === 200, `débil=${m3.estado} igual=${m4.estado} login con la actual=${sigueC.estado}`);

  const d = await crearCuenta('dinact', V1);
  psql(`UPDATE usuarios SET usu_activo = false WHERE usu_codigo = '${d.codigo}';`);
  await pedir('POST', '/auth/recuperar', { correo: d.correo });
  const cod3 = await codigoDe(d.correo);
  const m5 = await pedir('POST', '/auth/recuperar/verificar', { correo: d.correo, codigo: cod3.codigo, claveNueva: V2 });
  const sbd = await entrarSupabase(d.correo, V1);
  prueba('D14', 'Cuenta desactivada → 403 y la clave no cambia', m5.estado === 403 && sbd.estado === 200, `verificar=${m5.estado} supabase con la vieja=${sbd.estado}`);
}
