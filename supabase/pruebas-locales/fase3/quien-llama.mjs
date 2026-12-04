// A. quienLlama: el claim iss elige el camino. El token propio se verifica
// con JWT_SECRET_API (HS256, emisor y audiencia) y FN_SESION_VALIDA; si falla
// da 401 y nunca pasa a Supabase Auth. El de Supabase sigue como en la v16.
import {
  API, adm, api, b64, crearCuenta, entrarSupabase, firmarHS, firmarRS, http, llamadasAuth,
  pausa, propio, prueba, psql, randomBytes, ahora,
} from './comun.mjs';

export async function correr() {
  const CLAVE = 'F3-quien-Llama1';
  const cli = await crearCuenta('acli', CLAVE);
  const adm1 = await crearCuenta('aadm', CLAVE, { rol: 'Administrador' });
  await pausa(6000); // los tokens se emiten mas de 5 s despues de la credencial

  const tCli = firmarHS(propio(cli.id)), tAdm = firmarHS(propio(adm1.id));
  const v = await llamadasAuth(() => api('/cuenta', tCli));
  prueba('A1', 'Token propio válido (cliente) → 200 en /cuenta; la cuenta se carga con getUserById, no con getUser',
    v.r.estado === 200 && v.user === 0 && v.admin >= 1, `estado=${v.r.estado} GoTrue /user=${v.user} /admin/users=${v.admin}`);
  const a1 = await api('/admin/pedidos', tAdm), a2 = await api('/admin/pedidos', tCli), a3 = await api('/admin/yo', tAdm);
  prueba('A2', 'Token propio según rol: admin → 200 en /admin/pedidos y /admin/yo; cliente → 403 en /admin/pedidos',
    a1.estado === 200 && a3.estado === 200 && a2.estado === 403, `admin=${a1.estado} yo=${a3.estado} cliente=${a2.estado}`);

  // Tokens con iss propio que no valen: 401 y ninguna consulta a GoTrue.
  const [h, p, s] = tCli.split('.');
  const malos = [
    ['firma alterada', `${h}.${p}.${s.slice(0, -4)}${s.slice(-4) === 'AAAA' ? 'BBBB' : 'AAAA'}`],
    ['firmado con otro secreto', firmarHS(propio(cli.id), randomBytes(48).toString('base64'))],
    ['alg: none', `${b64({ alg: 'none', typ: 'JWT' })}.${b64(propio(cli.id))}.`],
    ['RS256', firmarRS(propio(cli.id))],
    ['otro aud', firmarHS(propio(cli.id, { aud: 'otra-cosa' }))],
    ['vencido', firmarHS(propio(cli.id, { iat: ahora() - 7200, exp: ahora() - 3600 }))],
    ['sin sub', firmarHS((({ sub, ...r }) => r)(propio(cli.id)))],
  ];
  let n = 3;
  for (const [nombre, tok] of malos) {
    const x = await llamadasAuth(() => api('/cuenta', tok));
    prueba(`A${n++}`, `iss propio, ${nombre} → 401 y sin consultar a Supabase Auth`, x.r.estado === 401 && x.user === 0 && x.admin === 0,
      `estado=${x.r.estado} GoTrue /user=${x.user} /admin/users=${x.admin}`);
  }

  psql(`UPDATE usuarios SET usu_activo = false WHERE usu_codigoauth = '${cli.id}';`);
  const d = await llamadasAuth(() => api('/cuenta', tCli));
  psql(`UPDATE usuarios SET usu_activo = true WHERE usu_codigoauth = '${cli.id}';`);
  const d2 = await api('/cuenta', tCli);
  prueba('A10', 'Cuenta desactivada después del token → 401 (FN_SESION_VALIDA) sin consultar a Auth; reactivada → 200',
    d.r.estado === 401 && d.user === 0 && d.admin === 0 && d2.estado === 200, `desactivada=${d.r.estado} GoTrue /user=${d.user} /admin/users=${d.admin} reactivada=${d2.estado}`);

  await http('PUT', `${API}/auth/v1/admin/users/${cli.id}`, adm, { password: 'F3-quien-Llama2' });
  const c = await api('/cuenta', tCli);
  prueba('A11', 'Clave cambiada (más de 5 s después del token) → el token viejo da 401', c.estado === 401, `estado=${c.estado}`);

  // El token de Supabase (sitio React) sigue en todas las rutas de hoy.
  const login = await entrarSupabase(adm1.correo, CLAVE);
  const sb = login.json.access_token;
  const s1 = await llamadasAuth(() => api('/cuenta', sb));
  const rutas = {};
  for (const ruta of ['/productos', '/pedidos', '/admin/yo', '/admin/pedidos', '/admin/productos']) rutas[ruta] = (await api(ruta, sb)).estado;
  prueba('A12', 'Token de Supabase → 200 en /cuenta, /productos, /pedidos, /admin/yo, /admin/pedidos y /admin/productos (pasa por getUser)',
    s1.r.estado === 200 && s1.user >= 1 && Object.values(rutas).every((e) => e === 200),
    `login=${login.estado} cuenta=${s1.r.estado} GoTrue /user=${s1.user} ${Object.entries(rutas).map(([k, e]) => `${k}=${e}`).join(' ')}`);

  const [sh, sp, ss] = sb.split('.');
  const m1 = await api('/cuenta', `${sh}.${sp}.${ss.slice(0, -4)}AAAA`), m2 = await api('/cuenta');
  prueba('A13', 'Token de Supabase alterado y sin token → 401, como en la v16', m1.estado === 401 && m2.estado === 401, `alterado=${m1.estado} sin=${m2.estado}`);
}
